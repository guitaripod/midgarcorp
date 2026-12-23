package appstore

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

type auditApp struct {
	Slug      string   `json:"slug"`
	TrackID   int      `json:"trackId"`
	Status    string   `json:"status"`
	Category  string   `json:"category"`
	Price     string   `json:"price"`
	Platforms []string `json:"platforms"`
}

type drift struct {
	field     string
	committed string
	live      string
}

// / AuditStore compares the committed landing-facts.json against the live,
// / per-app App Store listing and reports drift in the platform class, category
// / or price: the marks of a repositioning, such as a paid Apple TV app becoming
// / a free Mac app, which the hand-written landing copy has to follow. It exits
// / non-zero so the daily cron goes red and notifies.
// /
// / The listing's name, description, version, rating and dates are left out
// / because landing-live.json refreshes those every build.
func AuditStore() error {
	path := filepath.Join("src", "data", "landing-facts.json")
	raw, err := os.ReadFile(path)
	if err != nil {
		return err
	}
	var doc struct {
		Apps []auditApp `json:"apps"`
	}
	if err := json.Unmarshal(raw, &doc); err != nil {
		return err
	}

	annotate := os.Getenv("GITHUB_ACTIONS") == "true"
	checked, drifted, unverified := 0, 0, 0
	american := map[string]int{}

	fmt.Println("Auditing committed landing facts against the live App Store...")
	fmt.Println()

	for _, a := range doc.Apps {
		if a.Status != "live" {
			continue
		}
		checked++

		it, err := lookupApp(a.TrackID)
		if err != nil {
			unverified++
			fmt.Printf("  ? %-20s could not verify (%v)\n", a.Slug, err)
			continue
		}

		american[strconv.Itoa(a.TrackID)] = it.UserRatingCount

		drifts := diffStoreFacts(a, it)
		if len(drifts) == 0 {
			fmt.Printf("  ✓ %-20s in sync\n", a.Slug)
			continue
		}

		drifted++
		fmt.Printf("  ⚠ %-20s needs attention:\n", a.Slug)
		for _, d := range drifts {
			fmt.Printf("      %-12s %s  →  %s\n", d.field, d.committed, d.live)
		}
		if annotate {
			fmt.Printf("::error title=Store drift::%s: %s\n", a.Slug, summarizeDrift(drifts))
		}
	}

	fmt.Println()
	fmt.Printf("Checked %d live app(s): %d in sync, %d need attention, %d unverified.\n",
		checked, checked-drifted-unverified, drifted, unverified)

	if err := auditRatings(american, time.Now()); err != nil {
		fmt.Printf("  ⚠ %v\n", err)
		if annotate {
			fmt.Printf("::error title=Ratings::%v\n", err)
		}
		return err
	}
	fmt.Println("Worldwide ratings are fresh and count every American one.")

	if drifted > 0 {
		return fmt.Errorf("%d app(s) drifted structurally from the live App Store — refresh facts with scripts/fetch-store-assets.py and re-tune the landing copy", drifted)
	}
	return nil
}

func diffStoreFacts(a auditApp, it *iTunesApp) []drift {
	var out []drift

	committedClass := platformClass(a.Platforms)
	liveClass := liveStorePlatformClass(*it)
	if committedClass != liveClass {
		out = append(out, drift{"platform", committedClass, liveClass})
	}

	if !strings.EqualFold(strings.TrimSpace(a.Category), strings.TrimSpace(it.PrimaryGenreName)) {
		out = append(out, drift{"category", a.Category, it.PrimaryGenreName})
	}

	livePrice := priceLabel(it.Price)
	if a.Price != livePrice {
		out = append(out, drift{"price", a.Price, livePrice})
	}

	return out
}

// / platformClass collapses a committed platform list to the OS family that
// / defines the listing. iPhone or iPad anywhere in the list wins, so an iPhone
// / app that also ships a Mac, Watch or TV companion doesn't read as a platform
// / change — only an iOS↔macOS↔tvOS move does.
func platformClass(platforms []string) string {
	return classFromFamilies(hasDeviceFamily(platforms, "iPhone", "iPad"), hasDeviceFamily(platforms, "Mac"),
		hasDeviceFamily(platforms, "TV"), hasDeviceFamily(platforms, "Watch"))
}

// / liveStorePlatformClass classifies the live listing the same way as
// / platformClass, from the raw supportedDevices rather than the display
// / platforms, which an app's enhancement entry may override.
func liveStorePlatformClass(it iTunesApp) string {
	if it.Kind == "mac-software" {
		return "macOS"
	}
	if len(it.SupportedDevices) == 0 {
		return platformClass(mapDeviceTosPlatform(it))
	}
	devices := it.SupportedDevices
	return classFromFamilies(hasDeviceFamily(devices, "iPhone", "iPad"), hasDeviceFamily(devices, "Mac"),
		hasDeviceFamily(devices, "TV"), hasDeviceFamily(devices, "Watch"))
}

func hasDeviceFamily(names []string, markers ...string) bool {
	for _, name := range names {
		for _, marker := range markers {
			if strings.Contains(name, marker) {
				return true
			}
		}
	}
	return false
}

func classFromFamilies(ios, mac, tv, watch bool) string {
	switch {
	case ios:
		return "iOS"
	case mac:
		return "macOS"
	case tv:
		return "tvOS"
	case watch:
		return "watchOS"
	}
	return "iOS"
}

func summarizeDrift(drifts []drift) string {
	parts := make([]string, len(drifts))
	for i, d := range drifts {
		parts[i] = fmt.Sprintf("%s %s→%s", d.field, d.committed, d.live)
	}
	return strings.Join(parts, "; ")
}
