// Package paylink holds assets shared across the binary. Its only job today is
// to embed the static-exported Next.js frontend.
//
// The embed directive lives at the module root (not under internal/) because
// //go:embed paths cannot contain "..", so the directive must sit in a package
// whose directory has web/out as a descendant. cmd/server passes StaticFS into
// internal/httpapi.
package paylink

import "embed"

// StaticFS contains the built frontend under the web/out/ prefix. The "all:"
// prefix is required so the _next/ asset directory (its name starts with "_")
// is included — plain go:embed skips files/dirs beginning with "_" or ".".
//
//go:embed all:web/out
var StaticFS embed.FS
