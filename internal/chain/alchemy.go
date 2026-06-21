// Package chain reads the blockchain via Alchemy's JSON-RPC API.
package chain

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"math/big"
	"net/http"
	"strings"
	"time"

	"paylink/internal/config"
)

// Client is a minimal Alchemy JSON-RPC client (read-only).
type Client struct {
	url  string
	http *http.Client
}

// New builds a chain client for the configured Alchemy endpoint.
func New(cfg config.Config) *Client {
	return &Client{
		url:  cfg.AlchemyBaseURL(),
		http: &http.Client{Timeout: 15 * time.Second},
	}
}

type rpcRequest struct {
	JSONRPC string `json:"jsonrpc"`
	ID      int    `json:"id"`
	Method  string `json:"method"`
	Params  []any  `json:"params"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

// call performs a JSON-RPC request and unmarshals result into out.
func (c *Client) call(ctx context.Context, method string, params []any, out any) error {
	body, _ := json.Marshal(rpcRequest{JSONRPC: "2.0", ID: 1, Method: method, Params: params})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.url, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.http.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	var envelope struct {
		Result json.RawMessage `json:"result"`
		Error  *rpcError       `json:"error"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&envelope); err != nil {
		return fmt.Errorf("decode %s response: %w", method, err)
	}
	if envelope.Error != nil {
		return fmt.Errorf("%s rpc error %d: %s", method, envelope.Error.Code, envelope.Error.Message)
	}
	return json.Unmarshal(envelope.Result, out)
}

// CurrentBlock returns the latest block number.
func (c *Client) CurrentBlock(ctx context.Context) (int64, error) {
	var hexBlock string
	if err := c.call(ctx, "eth_blockNumber", []any{}, &hexBlock); err != nil {
		return 0, err
	}
	return parseHexInt(hexBlock)
}

// Transfer is one ERC-20 transfer to the recipient. ValueRaw is the EXACT
// base-unit amount (from rawContract.value) — never the lossy float field.
type Transfer struct {
	Hash     string
	Block    int64
	ValueRaw *big.Int
}

type assetTransfer struct {
	Hash        string `json:"hash"`
	BlockNum    string `json:"blockNum"` // hex
	RawContract struct {
		Value string `json:"value"` // hex base units — EXACT (never use the float "value")
	} `json:"rawContract"`
}

// Transfers returns every ERC-20 transfer of the given contract to recipient
// from fromBlock onward. Matching/attribution is the caller's job (see
// payments.Verify) — this is a pure fetch.
func (c *Client) Transfers(ctx context.Context, recipient, contract string, fromBlock int64) ([]Transfer, error) {
	params := []any{map[string]any{
		"fromBlock":         toHex(fromBlock),
		"toBlock":           "latest",
		"toAddress":         recipient,
		"contractAddresses": []string{contract},
		"category":          []string{"erc20"},
		"withMetadata":      false,
		"excludeZeroValue":  true,
		"order":             "asc",
	}}

	var result struct {
		Transfers []assetTransfer `json:"transfers"`
	}
	if err := c.call(ctx, "alchemy_getAssetTransfers", params, &result); err != nil {
		return nil, err
	}

	out := make([]Transfer, 0, len(result.Transfers))
	for _, t := range result.Transfers {
		val, ok := new(big.Int).SetString(strings.TrimPrefix(t.RawContract.Value, "0x"), 16)
		if !ok {
			continue
		}
		block, _ := parseHexInt(t.BlockNum)
		out = append(out, Transfer{Hash: t.Hash, Block: block, ValueRaw: val})
	}
	return out, nil
}

func toHex(n int64) string { return fmt.Sprintf("0x%x", n) }

func parseHexInt(s string) (int64, error) {
	n, ok := new(big.Int).SetString(strings.TrimPrefix(s, "0x"), 16)
	if !ok {
		return 0, fmt.Errorf("invalid hex int %q", s)
	}
	return n.Int64(), nil
}
