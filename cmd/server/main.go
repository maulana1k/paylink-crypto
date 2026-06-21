// Command server runs the paylink HTTP service: it serves the JSON API under
// /api and the embedded static frontend on everything else, as a single
// process suitable for one Cloud Run service.
package main

import (
	"context"
	"errors"
	"io/fs"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"paylink"
	"paylink/internal/config"
	"paylink/internal/httpapi"
)

func main() {
	cfg := config.Load()

	// The embedded files live under web/out; serve them rooted there.
	staticFS, err := fs.Sub(paylink.StaticFS, "web/out")
	if err != nil {
		log.Fatalf("sub static fs: %v", err)
	}

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           httpapi.NewRouter(cfg, staticFS),
		ReadHeaderTimeout: 10 * time.Second,
	}

	// Shut down cleanly on SIGINT/SIGTERM (Cloud Run sends SIGTERM).
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	go func() {
		log.Printf("listening on :%s", cfg.Port)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("server: %v", err)
		}
	}()

	<-ctx.Done()
	log.Println("shutting down")

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Fatalf("shutdown: %v", err)
	}
}
