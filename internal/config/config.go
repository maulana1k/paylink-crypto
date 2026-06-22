// Package config loads runtime configuration from environment variables.
package config

import (
	"os"
	"strconv"
	"strings"
)

// Config holds runtime settings.
type Config struct {
	Port string // HTTP listen port (Cloud Run injects PORT=8080)

	ProjectID     string // GCP project for Firestore; empty → DetectProjectID
	ChainID       string // EVM chain id, e.g. "84532" (Base Sepolia)
	AlchemyAPIKey string // Alchemy API key for chain reads
	USDCContract  string // USDC token contract on the active chain
	Confirmations int64  // blocks required before a payment is "confirmed"
	SweepToken    string // shared secret protecting POST /api/sweep ("" = disabled)
}

// Load reads configuration from the environment, applying Base Sepolia
// defaults for the chain settings.
func Load() Config {
	return Config{
		Port:          getenv("PORT", "8080"),
		ProjectID:     env("GCP_PROJECT"),
		ChainID:       getenv("CHAIN_ID", "84532"),
		AlchemyAPIKey: env("ALCHEMY_API_KEY"),
		USDCContract:  getenv("USDC_CONTRACT", "0x036CbD53842c5426634e7929541eC2318f3dCF7e"),
		Confirmations: atoi(getenv("CONFIRMATIONS", "2"), 2),
		SweepToken:    env("SWEEP_TOKEN"),
	}
}

// AlchemyBaseURL is the Base Sepolia JSON-RPC endpoint for the configured key.
func (c Config) AlchemyBaseURL() string {
	return "https://base-sepolia.g.alchemy.com/v2/" + c.AlchemyAPIKey
}

// MainnetURL is the Ethereum mainnet JSON-RPC endpoint, used for ENS resolution
// only (identity lives on mainnet even though payments are on Base Sepolia).
func (c Config) MainnetURL() string {
	return "https://eth-mainnet.g.alchemy.com/v2/" + c.AlchemyAPIKey
}

func atoi(s string, fallback int64) int64 {
	if n, err := strconv.ParseInt(s, 10, 64); err == nil {
		return n
	}
	return fallback
}

// env reads an environment variable, trimming surrounding whitespace so a stray
// space (e.g. GCP_PROJECT=" ") can't defeat the empty-value fallbacks downstream.
func env(key string) string {
	return strings.TrimSpace(os.Getenv(key))
}

func getenv(key, fallback string) string {
	if v := env(key); v != "" {
		return v
	}
	return fallback
}
