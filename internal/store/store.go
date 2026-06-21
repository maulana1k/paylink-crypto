package store

import (
	"context"
	"errors"

	"cloud.google.com/go/firestore"
	"google.golang.org/api/iterator"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

// ErrNotFound is returned by Get when no request exists for the given id.
var ErrNotFound = errors.New("request not found")

const collection = "requests"

// Store persists payment requests in Firestore.
type Store struct {
	client *firestore.Client
}

// New wraps a Firestore client.
func New(client *firestore.Client) *Store {
	return &Store{client: client}
}

// Create writes a new request under its ID.
func (s *Store) Create(ctx context.Context, r Request) error {
	_, err := s.client.Collection(collection).Doc(r.ID).Set(ctx, r)
	return err
}

// Get loads a request by ID, returning ErrNotFound if it doesn't exist.
func (s *Store) Get(ctx context.Context, id string) (Request, error) {
	snap, err := s.client.Collection(collection).Doc(id).Get(ctx)
	if err != nil {
		if status.Code(err) == codes.NotFound {
			return Request{}, ErrNotFound
		}
		return Request{}, err
	}
	var r Request
	if err := snap.DataTo(&r); err != nil {
		return Request{}, err
	}
	return r, nil
}

// ListUnsettled returns all requests that aren't in a terminal state, for the
// proactive sweep.
func (s *Store) ListUnsettled(ctx context.Context) ([]Request, error) {
	statuses := []string{StatusPending, StatusDetected, StatusUnderpaid, StatusOverpaid}
	it := s.client.Collection(collection).Where("status", "in", statuses).Documents(ctx)
	defer it.Stop()

	var out []Request
	for {
		snap, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			return nil, err
		}
		var r Request
		if err := snap.DataTo(&r); err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, nil
}

// UpdateVerification persists the result of an on-chain verification.
func (s *Store) UpdateVerification(ctx context.Context, id, status, txHash string, detectedBlock int64, deltaRaw string) error {
	_, err := s.client.Collection(collection).Doc(id).Update(ctx, []firestore.Update{
		{Path: "status", Value: status},
		{Path: "txHash", Value: txHash},
		{Path: "detectedBlock", Value: detectedBlock},
		{Path: "deltaRaw", Value: deltaRaw},
	})
	return err
}
