package httpapi

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"paylink/internal/chain"
	"paylink/internal/payments"
	"paylink/internal/store"
)

var addrRe = regexp.MustCompile(`^0x[0-9a-fA-F]{40}$`)

type createRequestBody struct {
	Label     string  `json:"label"`
	Amount    float64 `json:"amount"`
	Recipient string  `json:"recipient"`
}

type requestResponse struct {
	ID                    string `json:"id"`
	Label                 string `json:"label,omitempty"`
	Amount                string `json:"amount"`
	Recipient             string `json:"recipient"`
	ResolvedFrom          string `json:"resolvedFrom,omitempty"` // ENS name, if recipient was resolved
	ChainID               int    `json:"chainId"`
	Status                string `json:"status,omitempty"`
	TxHash                string `json:"txHash,omitempty"`
	Confirmations         int64  `json:"confirmations,omitempty"`
	ConfirmationsRequired int64  `json:"confirmationsRequired,omitempty"`
	Delta                 string `json:"delta,omitempty"` // human over/underpayment, e.g. "-0.0073"
	EIP681URI             string `json:"eip681Uri"`
}

// createRequest handles POST /api/requests.
func (a API) createRequest(w http.ResponseWriter, r *http.Request) {
	var body createRequestBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON body")
		return
	}

	recipient, resolvedFrom, err := a.resolveRecipient(r.Context(), body.Recipient)
	if err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}

	base := int64(body.Amount)
	if float64(base) != body.Amount || base <= 0 {
		writeErr(w, http.StatusBadRequest, "amount must be a positive whole number of USDC")
		return
	}

	display, amountRaw := payments.UniqueAmount(base)

	block, err := a.Chain.CurrentBlock(r.Context())
	if err != nil {
		log.Printf("createRequest: current block: %v", err)
		writeErr(w, http.StatusBadGateway, "could not read chain state")
		return
	}

	chainID := a.chainID()
	req := store.Request{
		ID:           store.NewID(),
		Label:        body.Label,
		Recipient:    recipient,
		Token:        "USDC",
		ChainID:      chainID,
		Amount:       display,
		AmountRaw:    amountRaw,
		CreatedBlock: block,
		Status:       store.StatusPending,
		CreatedAt:    time.Now().UTC(),
	}
	if err := a.Store.Create(r.Context(), req); err != nil {
		log.Printf("createRequest: store: %v", err)
		writeErr(w, http.StatusInternalServerError, "could not save request")
		return
	}

	resp := a.toResponse(req, 0)
	resp.ResolvedFrom = resolvedFrom
	writeJSON(w, http.StatusOK, resp)
}

// getRequest handles GET /api/requests/{id} with lazy on-chain verification.
func (a API) getRequest(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	req, err := a.Store.Get(r.Context(), id)
	if err == store.ErrNotFound {
		writeErr(w, http.StatusNotFound, "request not found")
		return
	}
	if err != nil {
		log.Printf("getRequest: store: %v", err)
		writeErr(w, http.StatusInternalServerError, "could not load request")
		return
	}

	req, currentBlock := a.verify(r.Context(), req)
	writeJSON(w, http.StatusOK, a.toResponse(req, currentBlock))
}

// terminal reports whether a status needs no further chain checks.
func terminal(status string) bool { return status == store.StatusConfirmed }

// verify lazily checks a non-terminal request against the chain, persisting and
// returning the updated request. Shared by getRequest and the sweep. Returns the
// current block (0 if the chain wasn't queried). Transient chain errors are
// logged and the current state is returned (so polling degrades gracefully).
func (a API) verify(ctx context.Context, req store.Request) (store.Request, int64) {
	if terminal(req.Status) {
		return req, 0
	}
	// Throttle: serve the recent result instead of re-hitting the chain.
	if a.cache != nil {
		if e, ok := a.cache.get(req.ID); ok {
			return e.req, e.currentBlock
		}
	}

	currentBlock, err := a.Chain.CurrentBlock(ctx)
	if err != nil {
		log.Printf("verify: current block: %v", err)
		return req, 0
	}
	transfers, err := a.Chain.Transfers(ctx, req.Recipient, a.Cfg.USDCContract, req.CreatedBlock)
	if err != nil {
		log.Printf("verify: transfers: %v", err)
		return req, 0
	}

	v := payments.Verify(transfers, req.AmountRaw, currentBlock, a.Cfg.Confirmations)
	if v.Status != req.Status || v.TxHash != req.TxHash {
		if err := a.Store.UpdateVerification(ctx, req.ID, v.Status, v.TxHash, v.Block, v.DeltaRaw); err != nil {
			log.Printf("verify: persist: %v", err)
		}
	}
	req.Status = v.Status
	req.TxHash = v.TxHash
	req.DetectedBlock = v.Block
	req.DeltaRaw = v.DeltaRaw
	if a.cache != nil {
		a.cache.put(req.ID, req, currentBlock)
	}
	return req, currentBlock
}

func (a API) toResponse(req store.Request, currentBlock int64) requestResponse {
	resp := requestResponse{
		ID:        req.ID,
		Label:     req.Label,
		Amount:    req.Amount,
		Recipient: req.Recipient,
		ChainID:   req.ChainID,
		Status:    req.Status,
		TxHash:    req.TxHash,
		EIP681URI: chain.BuildEIP681(a.Cfg.USDCContract, req.ChainID, req.Recipient, req.AmountRaw),
	}
	if req.Status == store.StatusDetected || req.Status == store.StatusConfirmed {
		resp.ConfirmationsRequired = a.Cfg.Confirmations
		if currentBlock > 0 && req.DetectedBlock > 0 {
			resp.Confirmations = currentBlock - req.DetectedBlock + 1
		} else if req.Status == store.StatusConfirmed {
			resp.Confirmations = a.Cfg.Confirmations
		}
	}
	if req.DeltaRaw != "" {
		resp.Delta = payments.FormatBaseUnits(req.DeltaRaw)
	}
	return resp
}

// resolveRecipient accepts a raw 0x address (used as-is) or an ENS name (e.g.
// "alice.eth"), which is resolved on Ethereum mainnet to its 0x address.
func (a API) resolveRecipient(ctx context.Context, input string) (addr, resolvedFrom string, err error) {
	input = strings.TrimSpace(input)
	if addrRe.MatchString(input) {
		return input, "", nil
	}
	if !strings.Contains(input, ".") {
		return "", "", &apiError{"recipient must be a 0x address or an ENS name"}
	}
	if a.Names == nil {
		return "", "", &apiError{"name resolution is unavailable"}
	}
	resolved, rerr := a.Names.Resolve(ctx, input)
	if rerr != nil {
		return "", "", &apiError{fmt.Sprintf("could not resolve %q", input)}
	}
	return resolved, input, nil
}

type apiError struct{ msg string }

func (e *apiError) Error() string { return e.msg }

func (a API) chainID() int {
	id, _ := strconv.Atoi(a.Cfg.ChainID)
	if id == 0 {
		return 84532 // Base Sepolia fallback
	}
	return id
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeErr(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}
