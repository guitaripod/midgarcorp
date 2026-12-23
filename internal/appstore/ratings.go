package appstore

import (
	"encoding/json"
	"fmt"
	"slices"
	"strings"
	"time"
)

const (
	ratingsURL    = "https://api.midgarcorp.cc/v1/ops/public/ratings"
	ratingsMaxAge = 48 * time.Hour
	// / ratingsSlack is how many ratings the App Store may be ahead of the sweep, which runs every
	// / half hour over counts that Apple's servers do not all raise at once.
	ratingsSlack = 2
)

type worldRatings struct {
	GeneratedAt time.Time `json:"generated_at"`
	Apps        map[string]struct {
		Count     int `json:"count"`
		Countries []struct {
			Country string `json:"country"`
			Count   int    `json:"count"`
		} `json:"countries"`
	} `json:"apps"`
}

// / auditRatings checks the worldwide ratings the app pages show against the American storefront:
// / they must have been read in the last two days and count every rating given there. The pages
// / themselves keep their last good copy, so this is what says that the sweep behind them stopped.
func auditRatings(american map[string]int, now time.Time) error {
	body, err := getWithRetry(ratingsURL)
	if err != nil {
		return fmt.Errorf("could not read the worldwide ratings: %w", err)
	}
	var world worldRatings
	if err := json.Unmarshal(body, &world); err != nil {
		return fmt.Errorf("could not read the worldwide ratings: %w", err)
	}
	return ratingsProblem(world, american, now)
}

// / ratingsProblem says what is wrong with the worldwide ratings, or nothing.
func ratingsProblem(world worldRatings, american map[string]int, now time.Time) error {
	if age := now.Sub(world.GeneratedAt); age > ratingsMaxAge {
		return fmt.Errorf("the worldwide ratings were last read %.0f hours ago: is storebot or libra watch down on arch?", age.Hours())
	}
	var behind []string
	for id, live := range american {
		counted := 0
		for _, row := range world.Apps[id].Countries {
			if row.Country == "US" {
				counted = row.Count
			}
		}
		if live > counted+ratingsSlack {
			behind = append(behind, fmt.Sprintf("%s has %d American ratings and %d counted", id, live, counted))
		}
	}
	if len(behind) == 0 {
		return nil
	}
	slices.Sort(behind)
	return fmt.Errorf("the worldwide ratings are behind the App Store: %s", strings.Join(behind, "; "))
}
