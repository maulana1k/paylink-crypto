package httpapi

import (
	"io/fs"
	"net/http"
	"path"
	"strings"
)

// spaHandler serves the embedded static-exported frontend with a single-page
// app fallback: requests that don't map to a real file (and aren't asset-like)
// are served index.html, so client-side routes resolve. Phase 0 only has "/",
// but this is already wired for future routes like /r.
func spaHandler(staticFS fs.FS) http.Handler {
	fileServer := http.FileServer(http.FS(staticFS))

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		reqPath := strings.TrimPrefix(path.Clean(r.URL.Path), "/")

		// Root or an existing file → let the file server handle it (correct
		// content types, range requests, etc.).
		if reqPath == "" {
			fileServer.ServeHTTP(w, r)
			return
		}
		if f, err := staticFS.Open(reqPath); err == nil {
			f.Close()
			fileServer.ServeHTTP(w, r)
			return
		}

		// A missing path that looks like an asset (has a file extension) is a
		// genuine 404 — don't mask a broken asset reference with the HTML shell.
		if path.Ext(reqPath) != "" {
			fileServer.ServeHTTP(w, r)
			return
		}

		// Otherwise fall back to the SPA shell. Serve index.html's bytes
		// directly: routing it back through http.FileServer would trigger its
		// "/index.html" → "./" redirect and loop.
		serveIndex(w, r, staticFS)
	})
}

func serveIndex(w http.ResponseWriter, r *http.Request, staticFS fs.FS) {
	data, err := fs.ReadFile(staticFS, "index.html")
	if err != nil {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(data)
}
