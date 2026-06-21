package payments

import (
	"math/big"

	"paylink/internal/chain"
)

// Verdict statuses (mirrored by store consts).
const (
	StatusPending   = "pending"
	StatusDetected  = "detected"  // matching transfer seen, not yet final
	StatusConfirmed = "confirmed" // matching transfer with >= N confirmations
	StatusUnderpaid = "underpaid"
	StatusOverpaid  = "overpaid"
)

// Verdict is the result of matching on-chain transfers against a request.
type Verdict struct {
	Status   string
	TxHash   string
	Block    int64  // block of the matched/attributed transfer (0 if none)
	DeltaRaw string // signed (value - amountRaw) for under/overpayment, else ""
}

// Verify decides a request's status from the transfers seen on-chain.
//
// Exact match on amountRaw (big.Int compare, never the float) is the only
// reliable attribution. If no exact match exists but a single transfer shares
// the request's whole-USDC amount, we surface it as under/overpaid — a
// best-effort heuristic for the common "payer dropped the unique suffix" case.
// A real memo/reference would make this exact; documented as a v1 limitation.
func Verify(transfers []chain.Transfer, amountRaw string, currentBlock, confirmations int64) Verdict {
	want, ok := new(big.Int).SetString(amountRaw, 10)
	if !ok {
		return Verdict{Status: StatusPending}
	}

	// 1) Exact match → detected/confirmed.
	for _, t := range transfers {
		if t.ValueRaw.Cmp(want) == 0 {
			status := StatusDetected
			if currentBlock-t.Block+1 >= confirmations {
				status = StatusConfirmed
			}
			return Verdict{Status: status, TxHash: t.Hash, Block: t.Block}
		}
	}

	// 2) Best-effort over/underpayment: a transfer with the same whole-USDC part.
	micro := big.NewInt(microPerUSDC)
	wantWhole := new(big.Int).Div(want, micro)
	for _, t := range transfers {
		if new(big.Int).Div(t.ValueRaw, micro).Cmp(wantWhole) != 0 {
			continue
		}
		delta := new(big.Int).Sub(t.ValueRaw, want)
		status := StatusUnderpaid
		if delta.Sign() > 0 {
			status = StatusOverpaid
		}
		return Verdict{Status: status, TxHash: t.Hash, Block: t.Block, DeltaRaw: delta.String()}
	}

	return Verdict{Status: StatusPending}
}
