package httpapi

import (
	"sync"
	"time"

	"paylink/internal/store"
)

// verifyCache throttles on-chain verification: within the TTL, repeated reads of
// the same request return the last result instead of hitting Alchemy again. This
// protects the free tier under the status page's ~6s polling.
type verifyCache struct {
	ttl time.Duration
	mu  sync.Mutex
	m   map[string]cacheEntry
}

type cacheEntry struct {
	req          store.Request
	currentBlock int64
	exp          time.Time
}

func newVerifyCache(ttl time.Duration) *verifyCache {
	return &verifyCache{ttl: ttl, m: make(map[string]cacheEntry)}
}

func (c *verifyCache) get(id string) (cacheEntry, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	e, ok := c.m[id]
	if !ok || time.Now().After(e.exp) {
		return cacheEntry{}, false
	}
	return e, true
}

func (c *verifyCache) put(id string, req store.Request, currentBlock int64) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.m[id] = cacheEntry{req: req, currentBlock: currentBlock, exp: time.Now().Add(c.ttl)}
}
