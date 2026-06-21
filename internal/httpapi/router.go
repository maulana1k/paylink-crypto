// Package httpapi wires the HTTP surface: the JSON API under /api and the
// embedded static frontend on everything else.
package httpapi

import (
	"io/fs"
	"net/http"

	"paylink/internal/config"
)

// NewRouter builds the application handler. staticFS must be rooted at the
// frontend's web/out directory (see paylink.StaticFS + fs.Sub in cmd/server).
//
// cfg is accepted now so Phase 1 handlers can use it without changing this
// signature; Phase 0 doesn't read it yet.
func NewRouter(_ config.Config, staticFS fs.FS) http.Handler {
	mux := http.NewServeMux()

	// JSON API.
	mux.HandleFunc("GET /api/health", health)

	// Everything else: the static SPA with index.html fallback.
	mux.Handle("/", spaHandler(staticFS))

	return logMiddleware(recoverMiddleware(mux))
}
