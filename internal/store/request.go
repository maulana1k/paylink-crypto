// Package store persists payment requests in Firestore.
package store

import "time"

// Status values for a payment request (mirrors payments.Verify).
const (
	StatusPending   = "pending"
	StatusDetected  = "detected"  // matching transfer seen, < N confirmations
	StatusConfirmed = "confirmed" // matching transfer, >= N confirmations (terminal)
	StatusUnderpaid = "underpaid"
	StatusOverpaid  = "overpaid"
)

// Request is a payment request (PRD §6). Stored in the `requests` collection.
type Request struct {
	ID            string    `firestore:"id"`
	Label         string    `firestore:"label"`
	Recipient     string    `firestore:"recipient"`
	Token         string    `firestore:"token"`
	ChainID       int       `firestore:"chainId"`
	Amount        string    `firestore:"amount"`       // display value w/ unique suffix, e.g. "25.007300"
	AmountRaw     string    `firestore:"amountRaw"`    // base-unit integer string, e.g. "25007300"
	CreatedBlock  int64     `firestore:"createdBlock"` // only scan transfers after this block
	Status        string    `firestore:"status"`
	TxHash        string    `firestore:"txHash"`
	DetectedBlock int64     `firestore:"detectedBlock"` // block of the matched transfer
	DeltaRaw      string    `firestore:"deltaRaw"`      // signed over/underpayment delta, base units
	CreatedAt     time.Time `firestore:"createdAt"`
}
