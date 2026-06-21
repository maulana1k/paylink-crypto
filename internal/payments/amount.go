// Package payments holds the unique-amount disambiguation logic.
package payments

import (
	"crypto/rand"
	"fmt"
	"math/big"
	"strconv"
	"strings"
)

// usdcDecimals is 6 — NOT the ERC-20 default of 18. Getting this wrong is the
// documented AI bug (PRD §9): a 25.0073 request becomes 25007300, not
// 25007300000000000000.
const usdcDecimals = 6

const microPerUSDC = 1_000_000 // 10^6

// UniqueAmount turns a whole-USDC request into a unique payable amount by
// appending a random suffix in the low decimals, so an incoming transfer can be
// matched by exact amount without an on-chain memo (PRD §5).
//
// All math is integer-only to avoid float rounding (the 6-decimals bug). For
// baseUSDC=25 it yields e.g. display "25.0073", amountRaw "25007300".
func UniqueAmount(baseUSDC int64) (display, amountRaw string) {
	// suffix r in [1,9999] occupies the lowest 4 fractional digits (r*100 in
	// micro-units → 0.000100 .. 0.999900), leaving the integer part untouched.
	// randInt(9998) is [0,9998]; +1 → [1,9999] (never 10000, which would carry).
	r := randInt(9998) + 1
	raw := baseUSDC*microPerUSDC + int64(r)*100
	return formatMicros(raw), strconv.FormatInt(raw, 10)
}

// FormatBaseUnits renders a base-unit integer string (possibly negative) as a
// human USDC decimal, e.g. "7300" → "0.0073", "-500000" → "-0.5".
func FormatBaseUnits(raw string) string {
	n, ok := new(big.Int).SetString(raw, 10)
	if !ok {
		return raw
	}
	neg := n.Sign() < 0
	if neg {
		n.Neg(n)
	}
	s := formatMicros(n.Int64())
	if neg {
		return "-" + s
	}
	return s
}

// formatMicros renders a base-unit (10^-6) integer as a decimal string with
// trailing zeros trimmed, e.g. 25007300 → "25.0073", 25000000 → "25".
func formatMicros(raw int64) string {
	intPart := raw / microPerUSDC
	frac := raw % microPerUSDC
	if frac == 0 {
		return strconv.FormatInt(intPart, 10)
	}
	fracStr := strings.TrimRight(fmt.Sprintf("%0*d", usdcDecimals, frac), "0")
	return strconv.FormatInt(intPart, 10) + "." + fracStr
}

// randInt returns a uniform random int in [0,max] using crypto/rand.
func randInt(max int) int {
	n, err := rand.Int(rand.Reader, big.NewInt(int64(max+1)))
	if err != nil {
		panic(err) // crypto/rand failure is unrecoverable
	}
	return int(n.Int64())
}
