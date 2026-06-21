package httpapi

import (
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/fstest"

	"paylink/internal/config"
)

func TestHealth(t *testing.T) {
	// Minimal in-memory frontend so NewRouter has a valid static FS without a
	// real build.
	staticFS := fstest.MapFS{
		"index.html": &fstest.MapFile{Data: []byte("<!doctype html><title>paylink</title>")},
	}
	srv := httptest.NewServer(NewRouter(config.Config{}, staticFS))
	defer srv.Close()

	res, err := http.Get(srv.URL + "/api/health")
	if err != nil {
		t.Fatalf("GET /api/health: %v", err)
	}
	defer res.Body.Close()

	if res.StatusCode != http.StatusOK {
		t.Errorf("status = %d, want %d", res.StatusCode, http.StatusOK)
	}
	if ct := res.Header.Get("Content-Type"); ct != "application/json" {
		t.Errorf("Content-Type = %q, want application/json", ct)
	}
	body, _ := io.ReadAll(res.Body)
	if got, want := string(body), `{"ok":true}`; got != want {
		t.Errorf("body = %q, want %q", got, want)
	}
}

func TestSPAFallback(t *testing.T) {
	staticFS := fstest.MapFS{
		"index.html": &fstest.MapFile{Data: []byte("SHELL")},
	}
	srv := httptest.NewServer(NewRouter(config.Config{}, staticFS))
	defer srv.Close()

	// An unknown non-asset route should fall back to the SPA shell.
	res, err := http.Get(srv.URL + "/some/unknown/route")
	if err != nil {
		t.Fatalf("GET unknown route: %v", err)
	}
	defer res.Body.Close()

	if res.StatusCode != http.StatusOK {
		t.Errorf("status = %d, want %d", res.StatusCode, http.StatusOK)
	}
	body, _ := io.ReadAll(res.Body)
	if got := string(body); got != "SHELL" {
		t.Errorf("body = %q, want SPA shell %q", got, "SHELL")
	}
}
