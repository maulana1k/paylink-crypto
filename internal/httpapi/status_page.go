package httpapi

import (
	"fmt"
	"html"
	"io/fs"
	"net/http"
	"regexp"
	"strings"

	"paylink/internal/store"
)

// statusPage serves the /r status page. It's special-cased (rather than served
// as a plain static file) so the Go server can inject per-request Open Graph /
// Twitter meta tags — the static export can't render those itself. The page then
// hydrates and polls as usual.
func (a API) statusPage(staticFS fs.FS) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		page, err := fs.ReadFile(staticFS, "r.html")
		if err != nil {
			http.Error(w, "not found", http.StatusNotFound)
			return
		}

		if id := r.URL.Query().Get("id"); id != "" {
			if req, err := a.Store.Get(r.Context(), id); err == nil {
				page = injectMeta(page, metaFor(req))
			}
		}

		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = w.Write(page)
	}
}

// metaFor builds the unfurl tags for a request.
func metaFor(req store.Request) string {
	title := fmt.Sprintf("Requesting %s USDC", req.Amount)
	if req.Label != "" {
		title += " — " + req.Label
	}
	desc := "Pay this request in USDC on Base. paylink confirms it automatically on-chain."
	switch req.Status {
	case store.StatusConfirmed:
		desc = "Paid ✅ — confirmed on-chain."
	case store.StatusDetected:
		desc = "Payment detected, confirming…"
	}
	// Only the per-request title/description. The branded og:image and
	// twitter:card=summary_large_image come from the static export's own tags,
	// which injectMeta leaves in place.
	return tag("og:title", title) +
		tag("og:description", desc) +
		tag("twitter:title", title) +
		tag("twitter:description", desc)
}

func tag(property, content string) string {
	return fmt.Sprintf(`<meta property=%q content=%q>`, property, html.EscapeString(content))
}

// overlapping meta tags the static export emits site-wide; we strip these so the
// per-request versions don't end up duplicated (scrapers may pick the wrong one).
var genericMetaRE = regexp.MustCompile(
	`<meta\s+(?:property|name)="(?:og:title|og:description|twitter:title|twitter:description)"[^>]*>`,
)

func injectMeta(page []byte, meta string) []byte {
	s := genericMetaRE.ReplaceAllString(string(page), "")
	if i := strings.Index(s, "</head>"); i >= 0 {
		return []byte(s[:i] + meta + s[i:])
	}
	return []byte(s)
}
