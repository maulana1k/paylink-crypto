// Package store persists payment requests in Firestore.
package store

import "time"

// Status values for a payment request.
const (
	StatusPending = "pending"
	StatusPaid    = "paid"
)

// Request is a payment request (PRD §6). Stored in the `requests` collection.
type Request struct {
	ID           string    `firestore:"id"`
	Label        string    `firestore:"label"`
	Recipient    string    `firestore:"recipient"`
	Token        string    `firestore:"token"`
	ChainID      int       `firestore:"chainId"`
	Amount       string    `firestore:"amount"`       // display value w/ unique suffix, e.g. "25.007300"
	AmountRaw    string    `firestore:"amountRaw"`    // base-unit integer string, e.g. "25007300"
	CreatedBlock int64     `firestore:"createdBlock"` // only scan transfers after this block
	Status       string    `firestore:"status"`
	TxHash       string    `firestore:"txHash"`
	CreatedAt    time.Time `firestore:"createdAt"`
}
