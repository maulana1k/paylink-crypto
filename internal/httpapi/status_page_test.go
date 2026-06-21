package httpapi

import (
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"

	"paylink/internal/store"
)

func TestStatusPage_InjectsMeta(t *testing.T) {
	st := newFakeStore()
	st.saved["abc"] = store.Request{ID: "abc", Label: "design work", Amount: "25.0073", Status: store.StatusPending}

	staticFS := fstest.MapFS{
		"r.html": &fstest.MapFile{Data: []byte("<html><head><title>paylink</title></head><body>app</body></html>")},
	}
	srv := httptest.NewServer(NewRouter(testAPI(st, &fakeChain{}), staticFS))
	defer srv.Close()

	res, err := http.Get(srv.URL + "/r?id=abc")
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	body, _ := io.ReadAll(res.Body)
	s := string(body)

	if !strings.Contains(s, `property="og:title" content="Requesting 25.0073 USDC — design work"`) {
		t.Errorf("missing/incorrect og:title in:\n%s", s)
	}
	if !strings.Contains(s, "<body>app</body>") {
		t.Error("page body not preserved")
	}
}

func TestStatusPage_NoIDServesPlain(t *testing.T) {
	staticFS := fstest.MapFS{
		"r.html": &fstest.MapFile{Data: []byte("<head></head>PLAIN")},
	}
	srv := httptest.NewServer(NewRouter(testAPI(newFakeStore(), &fakeChain{}), staticFS))
	defer srv.Close()

	res, _ := http.Get(srv.URL + "/r")
	body, _ := io.ReadAll(res.Body)
	if !strings.Contains(string(body), "PLAIN") || strings.Contains(string(body), "og:title") {
		t.Errorf("expected plain page without meta, got:\n%s", string(body))
	}
}
