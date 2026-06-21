package httpapi

import (
	"encoding/json"
	"log"
	"net/http"
	"regexp"
	"strconv"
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
	ID        string `json:"id"`
	Label     string `json:"label,omitempty"`
	Amount    string `json:"amount"`
	Recipient string `json:"recipient"`
	ChainID   int    `json:"chainId"`
	Status    string `json:"status,omitempty"`
	TxHash    string `json:"txHash,omitempty"`
	EIP681URI string `json:"eip681Uri"`
}

// createRequest handles POST /api/requests.
func (a API) createRequest(w http.ResponseWriter, r *http.Request) {
	var body createRequestBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON body")
		return
	}
	if !addrRe.MatchString(body.Recipient) {
		writeErr(w, http.StatusBadRequest, "recipient must be a 0x-prefixed 40-hex address")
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
		Recipient:    body.Recipient,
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

	writeJSON(w, http.StatusOK, requestResponse{
		ID:        req.ID,
		Amount:    req.Amount,
		Recipient: req.Recipient,
		ChainID:   chainID,
		EIP681URI: chain.BuildEIP681(a.Cfg.USDCContract, chainID, req.Recipient, req.AmountRaw),
	})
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

	// Lazily verify pending requests against the chain.
	if req.Status == store.StatusPending {
		txHash, found, ferr := a.Chain.FindTransfer(r.Context(), req.Recipient, a.Cfg.USDCContract, req.CreatedBlock, req.AmountRaw)
		if ferr != nil {
			// Transient chain error: don't fail the poll, return current state.
			log.Printf("getRequest: find transfer: %v", ferr)
		} else if found {
			if err := a.Store.MarkPaid(r.Context(), id, txHash); err != nil {
				log.Printf("getRequest: mark paid: %v", err)
			} else {
				req.Status = store.StatusPaid
				req.TxHash = txHash
			}
		}
	}

	writeJSON(w, http.StatusOK, requestResponse{
		ID:        req.ID,
		Label:     req.Label,
		Amount:    req.Amount,
		Recipient: req.Recipient,
		ChainID:   req.ChainID,
		Status:    req.Status,
		TxHash:    req.TxHash,
		EIP681URI: chain.BuildEIP681(a.Cfg.USDCContract, req.ChainID, req.Recipient, req.AmountRaw),
	})
}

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
