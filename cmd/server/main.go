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

	"cloud.google.com/go/firestore"

	"paylink"
	"paylink/internal/chain"
	"paylink/internal/config"
	"paylink/internal/httpapi"
	"paylink/internal/store"
)

func main() {
	cfg := config.Load()

	// The embedded files live under web/out; serve them rooted there.
	staticFS, err := fs.Sub(paylink.StaticFS, "web/out")
	if err != nil {
		log.Fatalf("sub static fs: %v", err)
	}

	// Firestore via ADC (no key files). Empty ProjectID → auto-detect.
	projectID := cfg.ProjectID
	if projectID == "" {
		projectID = firestore.DetectProjectID
	}
	fsClient, err := firestore.NewClient(context.Background(), projectID)
	if err != nil {
		log.Fatalf("firestore client: %v", err)
	}
	defer fsClient.Close()

	api := httpapi.API{
		Cfg:   cfg,
		Store: store.New(fsClient),
		Chain: chain.New(cfg),
		Names: chain.NewENS(cfg.MainnetURL()),
	}

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           httpapi.NewRouter(api, staticFS),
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
