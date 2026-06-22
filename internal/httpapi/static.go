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

		// Root → serve index.html.
		if reqPath == "" {
			fileServer.ServeHTTP(w, r)
			return
		}

		// Asset (has an extension): serve it, or let the file server 404 — don't
		// mask a broken asset reference with the HTML shell.
		if path.Ext(reqPath) != "" {
			fileServer.ServeHTTP(w, r)
			return
		}

		// Extensionless real file: the metadata image routes export as plain
		// files (out/icon, out/opengraph-image, …) and are referenced without an
		// extension. Serve the file rather than falling through to the SPA shell.
		if info, err := fs.Stat(staticFS, reqPath); err == nil && !info.IsDir() {
			fileServer.ServeHTTP(w, r)
			return
		}

		// Clean route like /create: prefer the exported <route>.html so we serve
		// it directly instead of triggering http.FileServer's directory redirect.
		if f, err := staticFS.Open(reqPath + ".html"); err == nil {
			f.Close()
			r.URL.Path = "/" + reqPath + ".html"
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
