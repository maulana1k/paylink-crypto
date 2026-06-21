// Package config loads runtime configuration from environment variables.
package config

import "os"

// Config holds runtime settings. Only Port is used in Phase 0; the chain
// fields are pre-wired for Phase 1 (Firestore + Alchemy verification) and have
// no behavior yet.
type Config struct {
	Port string // HTTP listen port (Cloud Run injects PORT=8080)

	// --- Phase 1 (unused in Phase 0) ---
	ChainID       string // EVM chain id, e.g. "84532" (Base Sepolia)
	AlchemyAPIKey string // Alchemy API key for chain reads
	USDCContract  string // USDC token contract on the active chain
}

// Load reads configuration from the environment, applying Base Sepolia
// defaults for the chain settings.
func Load() Config {
	return Config{
		Port:          getenv("PORT", "8080"),
		ChainID:       getenv("CHAIN_ID", "84532"),
		AlchemyAPIKey: os.Getenv("ALCHEMY_API_KEY"),
		USDCContract:  getenv("USDC_CONTRACT", "0x036CbD53842c5426634e7929541eC2318f3dCF7e"),
	}
}

func getenv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
