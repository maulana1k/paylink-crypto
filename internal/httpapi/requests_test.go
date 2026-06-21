package httpapi

import (
	"context"
	"encoding/json"
	"math/big"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"

	"paylink/internal/chain"
	"paylink/internal/config"
	"paylink/internal/store"
)

// --- fakes ---

type fakeStore struct {
	saved map[string]store.Request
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
func (f *fakeStore) ListUnsettled(context.Context) ([]store.Request, error) {
	var out []store.Request
	for _, r := range f.saved {
		if r.Status != store.StatusConfirmed {
			out = append(out, r)
		}
	}
	return out, nil
}
func (f *fakeStore) UpdateVerification(_ context.Context, id, status, txHash string, detectedBlock int64, deltaRaw string) error {
	r := f.saved[id]
	r.Status, r.TxHash, r.DetectedBlock, r.DeltaRaw = status, txHash, detectedBlock, deltaRaw
	f.saved[id] = r
	return nil
}

type fakeChain struct {
	block     int64
	transfers []chain.Transfer
}

func (f *fakeChain) CurrentBlock(context.Context) (int64, error) { return f.block, nil }
func (f *fakeChain) Transfers(context.Context, string, string, int64) ([]chain.Transfer, error) {
	return f.transfers, nil
}

func testAPI(st RequestStore, ch ChainReader) API {
	return API{
		Cfg: config.Config{
			ChainID:       "84532",
			USDCContract:  "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
			Confirmations: 1,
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

func TestGetRequest_FlipsToConfirmed(t *testing.T) {
	st := newFakeStore()
	st.saved["abc"] = store.Request{
		ID: "abc", Recipient: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
		AmountRaw: "25007300", Status: store.StatusPending, ChainID: 84532,
	}
	ch := &fakeChain{
		block: 100,
		transfers: []chain.Transfer{
			{Hash: "0xdeadbeef", Block: 100, ValueRaw: big.NewInt(25007300)},
		},
	}
	srv := httptest.NewServer(NewRouter(testAPI(st, ch), testStaticFS()))
	defer srv.Close()

	res, err := http.Get(srv.URL + "/api/requests/abc")
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	var out requestResponse
	json.NewDecoder(res.Body).Decode(&out)
	if out.Status != store.StatusConfirmed || out.TxHash != "0xdeadbeef" {
		t.Fatalf("got status=%q tx=%q, want confirmed/0xdeadbeef", out.Status, out.TxHash)
	}
	if st.saved["abc"].Status != store.StatusConfirmed {
		t.Error("store not updated to confirmed")
	}
}

func TestSweep_Auth(t *testing.T) {
	st := newFakeStore()
	api := testAPI(st, &fakeChain{block: 100})
	api.Cfg.SweepToken = "secret"
	srv := httptest.NewServer(NewRouter(api, testStaticFS()))
	defer srv.Close()

	// No token → 403.
	res, _ := http.Post(srv.URL+"/api/sweep", "application/json", nil)
	if res.StatusCode != http.StatusForbidden {
		t.Fatalf("no-token status = %d, want 403", res.StatusCode)
	}

	// Correct token → 200.
	req, _ := http.NewRequest(http.MethodPost, srv.URL+"/api/sweep", nil)
	req.Header.Set("X-Sweep-Token", "secret")
	res2, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	if res2.StatusCode != http.StatusOK {
		t.Fatalf("token status = %d, want 200", res2.StatusCode)
	}
}

func TestSweep_Disabled(t *testing.T) {
	srv := httptest.NewServer(NewRouter(testAPI(newFakeStore(), &fakeChain{}), testStaticFS()))
	defer srv.Close()
	res, _ := http.Post(srv.URL+"/api/sweep", "application/json", nil)
	if res.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("disabled status = %d, want 503", res.StatusCode)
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
