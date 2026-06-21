package payments

import (
	"math/big"
	"testing"

	"paylink/internal/chain"
)

func tf(hash string, block int64, value int64) chain.Transfer {
	return chain.Transfer{Hash: hash, Block: block, ValueRaw: big.NewInt(value)}
}

func TestVerify(t *testing.T) {
	const amountRaw = "25007300" // 25.0073 USDC

	tests := []struct {
		name       string
		transfers  []chain.Transfer
		current    int64
		confs      int64
		wantStatus string
		wantTx     string
		wantDelta  string
	}{
		{
			name:       "no transfers → pending",
			transfers:  nil,
			current:    100,
			confs:      2,
			wantStatus: StatusPending,
		},
		{
			name:       "exact match, low confs → detected",
			transfers:  []chain.Transfer{tf("0xaa", 100, 25007300)},
			current:    100,
			confs:      2,
			wantStatus: StatusDetected,
			wantTx:     "0xaa",
		},
		{
			name:       "exact match, enough confs → confirmed",
			transfers:  []chain.Transfer{tf("0xbb", 100, 25007300)},
			current:    105,
			confs:      2,
			wantStatus: StatusConfirmed,
			wantTx:     "0xbb",
		},
		{
			name:       "dropped the suffix → underpaid",
			transfers:  []chain.Transfer{tf("0xcc", 100, 25000000)}, // 25.00
			current:    105,
			confs:      2,
			wantStatus: StatusUnderpaid,
			wantTx:     "0xcc",
			wantDelta:  "-7300",
		},
		{
			name:       "sent too much (same whole) → overpaid",
			transfers:  []chain.Transfer{tf("0xdd", 100, 25500000)}, // 25.50
			current:    105,
			confs:      2,
			wantStatus: StatusOverpaid,
			wantTx:     "0xdd",
			wantDelta:  "492700",
		},
		{
			name:       "unrelated amount → pending (no false attribution)",
			transfers:  []chain.Transfer{tf("0xee", 100, 99000000)}, // 99
			current:    105,
			confs:      2,
			wantStatus: StatusPending,
		},
		{
			name:       "exact match wins over a near candidate",
			transfers:  []chain.Transfer{tf("0xff", 100, 25000000), tf("0x11", 101, 25007300)},
			current:    110,
			confs:      2,
			wantStatus: StatusConfirmed,
			wantTx:     "0x11",
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			v := Verify(tc.transfers, amountRaw, tc.current, tc.confs)
			if v.Status != tc.wantStatus {
				t.Errorf("status = %q, want %q", v.Status, tc.wantStatus)
			}
			if v.TxHash != tc.wantTx {
				t.Errorf("txHash = %q, want %q", v.TxHash, tc.wantTx)
			}
			if v.DeltaRaw != tc.wantDelta {
				t.Errorf("deltaRaw = %q, want %q", v.DeltaRaw, tc.wantDelta)
			}
		})
	}
}
