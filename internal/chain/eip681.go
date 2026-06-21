package chain

import "fmt"

// BuildEIP681 returns an EIP-681 payment URI that wallets parse to prefill a
// USDC transfer of amountRaw base units to recipient on the given chain:
//
//	ethereum:<contract>@<chainId>/transfer?address=<recipient>&uint256=<amountRaw>
func BuildEIP681(contract string, chainID int, recipient, amountRaw string) string {
	return fmt.Sprintf("ethereum:%s@%d/transfer?address=%s&uint256=%s",
		contract, chainID, recipient, amountRaw)
}
