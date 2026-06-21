package store

import "crypto/rand"

// idAlphabet is URL-safe and link-friendly (no lookalike chars excluded for
// simplicity; 64-char set keeps IDs short and high-entropy).
const idAlphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_"

// NewID returns a 21-char unguessable, nanoid-style ID. Link security relies on
// this for v1 (PRD §6), so it must be high-entropy.
func NewID() string {
	const n = 21
	b := make([]byte, n)
	rand.Read(b) // crypto/rand.Read never returns an error on supported platforms
	for i := range b {
		b[i] = idAlphabet[int(b[i])&63]
	}
	return string(b)
}
