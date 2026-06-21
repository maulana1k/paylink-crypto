// Package httpapi wires the HTTP surface: the JSON API under /api and the
// embedded static frontend on everything else.
package httpapi

import (
	"context"
	"io/fs"
	"net/http"
	"time"

	"paylink/internal/chain"
	"paylink/internal/config"
	"paylink/internal/store"
)

// RequestStore is the persistence behavior the handlers need (satisfied by
// *store.Store; a fake is used in tests).
type RequestStore interface {
	Create(ctx context.Context, r store.Request) error
	Get(ctx context.Context, id string) (store.Request, error)
	ListUnsettled(ctx context.Context) ([]store.Request, error)
	UpdateVerification(ctx context.Context, id, status, txHash string, detectedBlock int64, deltaRaw string) error
}

// ChainReader is the on-chain behavior the handlers need (satisfied by
// *chain.Client; a fake is used in tests).
type ChainReader interface {
	CurrentBlock(ctx context.Context) (int64, error)
	Transfers(ctx context.Context, recipient, contract string, fromBlock int64) ([]chain.Transfer, error)
}

// NameResolver resolves an ENS name to a 0x address (satisfied by *chain.ENS).
type NameResolver interface {
	Resolve(ctx context.Context, name string) (string, error)
}

// API holds handler dependencies.
type API struct {
	Cfg   config.Config
	Store RequestStore
	Chain ChainReader
	Names NameResolver // optional; nil disables ENS resolution

	cache *verifyCache // throttles chain reads; set by NewRouter
}

// NewRouter builds the application handler. staticFS must be rooted at the
// frontend's web/out directory (see paylink.StaticFS + fs.Sub in cmd/server).
func NewRouter(api API, staticFS fs.FS) http.Handler {
	if api.cache == nil {
		api.cache = newVerifyCache(5 * time.Second)
	}

	mux := http.NewServeMux()

	mux.HandleFunc("GET /api/health", health)
	mux.HandleFunc("POST /api/requests", api.createRequest)
	mux.HandleFunc("GET /api/requests/{id}", api.getRequest)
	mux.HandleFunc("POST /api/sweep", api.sweep)

	// /r is special-cased to inject per-request unfurl meta tags.
	mux.Handle("GET /r", api.statusPage(staticFS))

	// Everything else: the static SPA with index.html fallback.
	mux.Handle("/", spaHandler(staticFS))

	return logMiddleware(recoverMiddleware(mux))
}
