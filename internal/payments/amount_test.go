package payments

import (
	"strconv"
	"strings"
	"testing"
)

// TestUniqueAmount_SixDecimals guards the documented 6-decimals bug (PRD §9):
// amountRaw must be base*10^6 + suffix*100, never the 18-decimal magnitude.
func TestUniqueAmount_SixDecimals(t *testing.T) {
	for i := 0; i < 1000; i++ {
		display, amountRaw := UniqueAmount(25)

		raw, err := strconv.ParseInt(amountRaw, 10, 64)
		if err != nil {
			t.Fatalf("amountRaw %q not an integer: %v", amountRaw, err)
		}
		// 25 USDC at 6 decimals = 25_000_000; suffix r*100 ∈ [100, 999_900].
		if raw < 25_000_100 || raw > 25_999_900 {
			t.Fatalf("amountRaw %d outside expected 6-decimal range for base 25", raw)
		}
		if raw%100 != 0 {
			t.Fatalf("amountRaw %d should have suffix in micro-units of 100", raw)
		}
		// Must NOT be an 18-decimal magnitude.
		if len(amountRaw) > 12 {
			t.Fatalf("amountRaw %q looks like 18-decimal magnitude", amountRaw)
		}

		// display must round-trip back to amountRaw.
		if got := mustMicros(t, display); got != raw {
			t.Fatalf("display %q → %d, want %d", display, got, raw)
		}
		if !strings.HasPrefix(display, "25.00") && !strings.HasPrefix(display, "25.0") && !strings.HasPrefix(display, "25.") {
			t.Fatalf("display %q not in 25.xxxx form", display)
		}
	}
}

func TestFormatMicros(t *testing.T) {
	cases := map[int64]string{
		25_007_300: "25.0073",
		25_000_700: "25.0007",
		25_000_000: "25",
		1_500_000:  "1.5",
	}
	for raw, want := range cases {
		if got := formatMicros(raw); got != want {
			t.Errorf("formatMicros(%d) = %q, want %q", raw, got, want)
		}
	}
}

// mustMicros parses a decimal display string back to base units (×10^6)
// independently of the production formatter.
func mustMicros(t *testing.T, display string) int64 {
	t.Helper()
	parts := strings.SplitN(display, ".", 2)
	whole, err := strconv.ParseInt(parts[0], 10, 64)
	if err != nil {
		t.Fatalf("bad whole part in %q: %v", display, err)
	}
	raw := whole * microPerUSDC
	if len(parts) == 2 {
		frac := parts[1]
		for len(frac) < usdcDecimals {
			frac += "0"
		}
		f, err := strconv.ParseInt(frac, 10, 64)
		if err != nil {
			t.Fatalf("bad frac part in %q: %v", display, err)
		}
		raw += f
	}
	return raw
}
