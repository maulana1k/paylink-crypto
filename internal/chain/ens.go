package chain

import (
	"bytes"
	"context"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"golang.org/x/crypto/sha3"
)

// ensRegistry is the canonical ENS registry on Ethereum mainnet.
const ensRegistry = "0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e"

// Function selectors: resolver(bytes32) and addr(bytes32).
const (
	selResolver = "0178b8bf"
	selAddr     = "3b3b57de"
)

// ErrUnresolved is returned when a name has no address record.
var ErrUnresolved = errors.New("name does not resolve to an address")

// ENS resolves .eth names to addresses against an Ethereum **mainnet** RPC.
// Identity lives on mainnet even though payments settle on Base Sepolia, so this
// must point at mainnet — never the testnet endpoint.
type ENS struct {
	url  string
	http *http.Client
}

// NewENS builds a resolver for the given mainnet JSON-RPC URL.
func NewENS(mainnetURL string) *ENS {
	return &ENS{url: mainnetURL, http: &http.Client{Timeout: 10 * time.Second}}
}

// Resolve returns the 0x address a name points to, or an error.
func (e *ENS) Resolve(ctx context.Context, name string) (string, error) {
	name = strings.ToLower(strings.TrimSpace(name))
	node := namehash(name)
	nodeHex := hex.EncodeToString(node[:])

	// 1) registry.resolver(node)
	resolverAddr, err := e.ethCallAddress(ctx, ensRegistry, selResolver+nodeHex)
	if err != nil {
		return "", err
	}
	if isZeroAddr(resolverAddr) {
		return "", ErrUnresolved
	}

	// 2) resolver.addr(node)
	addr, err := e.ethCallAddress(ctx, resolverAddr, selAddr+nodeHex)
	if err != nil {
		return "", err
	}
	if isZeroAddr(addr) {
		return "", ErrUnresolved
	}
	return addr, nil
}

// ethCallAddress performs eth_call and decodes a 32-byte, left-padded address.
func (e *ENS) ethCallAddress(ctx context.Context, to, data string) (string, error) {
	params := []any{
		map[string]string{"to": to, "data": "0x" + data},
		"latest",
	}
	body, _ := json.Marshal(rpcRequest{JSONRPC: "2.0", ID: 1, Method: "eth_call", Params: params})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, e.url, bytes.NewReader(body))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := e.http.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	var env struct {
		Result string    `json:"result"`
		Error  *rpcError `json:"error"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&env); err != nil {
		return "", err
	}
	if env.Error != nil {
		return "", fmt.Errorf("eth_call: %s", env.Error.Message)
	}
	clean := strings.TrimPrefix(env.Result, "0x")
	if len(clean) < 64 {
		return "", ErrUnresolved
	}
	// Address is the low 20 bytes of the 32-byte word.
	return "0x" + clean[24:64], nil
}

// namehash implements the ENS namehash algorithm (EIP-137).
func namehash(name string) [32]byte {
	var node [32]byte
	if name == "" {
		return node
	}
	labels := strings.Split(name, ".")
	for i := len(labels) - 1; i >= 0; i-- {
		labelHash := keccak256([]byte(labels[i]))
		node = keccak256(append(node[:], labelHash[:]...))
	}
	return node
}

func keccak256(data []byte) [32]byte {
	h := sha3.NewLegacyKeccak256()
	h.Write(data)
	var out [32]byte
	copy(out[:], h.Sum(nil))
	return out
}

func isZeroAddr(addr string) bool {
	clean := strings.TrimPrefix(strings.ToLower(addr), "0x")
	return clean == "" || strings.Trim(clean, "0") == ""
}
