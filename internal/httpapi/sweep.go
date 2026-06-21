package httpapi

import (
	"log"
	"net/http"
)

// sweep handles POST /api/sweep: it re-verifies every non-terminal request
// against the chain. Intended for a Cloud Scheduler job (~1/min) so status
// advances even when nobody is viewing a request. Lazy on-read verification
// still runs; this is a proactive backup.
//
// Protected by a shared secret: the request must carry X-Sweep-Token matching
// SWEEP_TOKEN. If the token isn't configured, the endpoint is disabled.
func (a API) sweep(w http.ResponseWriter, r *http.Request) {
	if a.Cfg.SweepToken == "" {
		writeErr(w, http.StatusServiceUnavailable, "sweep is not enabled")
		return
	}
	if r.Header.Get("X-Sweep-Token") != a.Cfg.SweepToken {
		writeErr(w, http.StatusForbidden, "forbidden")
		return
	}

	reqs, err := a.Store.ListUnsettled(r.Context())
	if err != nil {
		log.Printf("sweep: list: %v", err)
		writeErr(w, http.StatusInternalServerError, "could not list requests")
		return
	}

	updated := 0
	for _, req := range reqs {
		after, _ := a.verify(r.Context(), req)
		if after.Status != req.Status {
			updated++
		}
	}
	writeJSON(w, http.StatusOK, map[string]int{"checked": len(reqs), "updated": updated})
}
