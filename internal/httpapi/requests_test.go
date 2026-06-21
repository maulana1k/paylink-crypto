package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"

	"paylink/internal/config"
	"paylink/internal/store"
)

// --- fakes ---

type fakeStore struct {
	saved    map[string]store.Request
	paidTx   string
	failNext bool
}

func newFakeStore() *fakeStore { return &fakeStore{saved: map[string]store.Request{}} }

func (f *fakeStore) Create(_ context.Context, r store.Request) error {
	f.saved[r.ID] = r
	return nil
}
func (f *fakeStore) Get(_ context.Context, id string) (store.Request, error) {
	r, ok := f.saved[id]
	if !ok {
		return store.Request{}, store.ErrNotFound
	}
	return r, nil
}
func (f *fakeStore) MarkPaid(_ context.Context, id, txHash string) error {
	r := f.saved[id]
	r.Status = store.StatusPaid
	r.TxHash = txHash
	f.saved[id] = r
	f.paidTx = txHash
	return nil
}

type fakeChain struct {
	block   int64
	matchTx string // non-empty → FindTransfer reports a match
}

func (f *fakeChain) CurrentBlock(context.Context) (int64, error) { return f.block, nil }
func (f *fakeChain) FindTransfer(_ context.Context, _, _ string, _ int64, _ string) (string, bool, error) {
	if f.matchTx == "" {
		return "", false, nil
	}
	return f.matchTx, true, nil
}

func testAPI(st RequestStore, ch ChainReader) API {
	return API{
		Cfg: config.Config{
			ChainID:      "84532",
			USDCContract: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
		},
		Store: st,
		Chain: ch,
	}
}

func testStaticFS() fstest.MapFS {
	return fstest.MapFS{"index.html": &fstest.MapFile{Data: []byte("SHELL")}}
}

// --- tests ---

func TestCreateRequest(t *testing.T) {
	st := newFakeStore()
	srv := httptest.NewServer(NewRouter(testAPI(st, &fakeChain{block: 100}), testStaticFS()))
	defer srv.Close()

	res, err := http.Post(srv.URL+"/api/requests", "application/json",
		strings.NewReader(`{"label":"design","amount":25,"recipient":"0x036CbD53842c5426634e7929541eC2318f3dCF7e"}`))
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want 200", res.StatusCode)
	}

	var out requestResponse
	json.NewDecoder(res.Body).Decode(&out)
	if out.ID == "" {
		t.Fatal("missing id")
	}
	if !strings.HasPrefix(out.EIP681URI, "ethereum:0x036CbD53842c5426634e7929541eC2318f3dCF7e@84532/transfer?") {
		t.Errorf("unexpected eip681Uri: %q", out.EIP681URI)
	}
	saved := st.saved[out.ID]
	if saved.Status != store.StatusPending || saved.CreatedBlock != 100 {
		t.Errorf("saved request wrong: %+v", saved)
	}
}

func TestCreateRequest_BadAddress(t *testing.T) {
	srv := httptest.NewServer(NewRouter(testAPI(newFakeStore(), &fakeChain{}), testStaticFS()))
	defer srv.Close()
	res, _ := http.Post(srv.URL+"/api/requests", "application/json",
		strings.NewReader(`{"amount":25,"recipient":"nope"}`))
	if res.StatusCode != http.StatusBadRequest {
		t.Fatalf("status = %d, want 400", res.StatusCode)
	}
}

func TestGetRequest_FlipsToPaid(t *testing.T) {
	st := newFakeStore()
	st.saved["abc"] = store.Request{
		ID: "abc", Recipient: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
		AmountRaw: "25007300", Status: store.StatusPending, ChainID: 84532,
	}
	ch := &fakeChain{matchTx: "0xdeadbeef"}
	srv := httptest.NewServer(NewRouter(testAPI(st, ch), testStaticFS()))
	defer srv.Close()

	res, err := http.Get(srv.URL + "/api/requests/abc")
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	var out requestResponse
	json.NewDecoder(res.Body).Decode(&out)
	if out.Status != store.StatusPaid || out.TxHash != "0xdeadbeef" {
		t.Fatalf("got status=%q tx=%q, want paid/0xdeadbeef", out.Status, out.TxHash)
	}
	if st.saved["abc"].Status != store.StatusPaid {
		t.Error("store not updated to paid")
	}
}

func TestGetRequest_NotFound(t *testing.T) {
	srv := httptest.NewServer(NewRouter(testAPI(newFakeStore(), &fakeChain{}), testStaticFS()))
	defer srv.Close()
	res, _ := http.Get(srv.URL + "/api/requests/missing")
	if res.StatusCode != http.StatusNotFound {
		t.Fatalf("status = %d, want 404", res.StatusCode)
	}
}
