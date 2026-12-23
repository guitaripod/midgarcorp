package appstore

import (
	"encoding/json"
	"strings"
	"testing"
	"time"
)

func TestRatingsProblem(t *testing.T) {
	var world worldRatings
	body := `{"generated_at":"2026-12-23T02:45:39.000Z","apps":{"1":{"count":9,"countries":[{"country":"US","count":4},{"country":"FI","count":5}]}}}`
	if err := json.Unmarshal([]byte(body), &world); err != nil {
		t.Fatal(err)
	}
	read := world.GeneratedAt
	cases := []struct {
		name     string
		american map[string]int
		now      time.Time
		want     string
	}{
		{"fresh and complete", map[string]int{"1": 4, "2": 0}, read.Add(time.Hour), ""},
		{"a sweep behind", map[string]int{"1": 6}, read.Add(time.Hour), ""},
		{"many behind", map[string]int{"1": 7}, read.Add(time.Hour), "1 has 7 American ratings and 4 counted"},
		{"an app nobody swept", map[string]int{"2": 3}, read.Add(time.Hour), "2 has 3 American ratings and 0 counted"},
		{"old", map[string]int{"1": 4}, read.Add(72 * time.Hour), "last read 72 hours ago"},
	}
	for _, c := range cases {
		err := ratingsProblem(world, c.american, c.now)
		if c.want == "" && err != nil {
			t.Errorf("%s: unexpected %v", c.name, err)
		}
		if c.want != "" && (err == nil || !strings.Contains(err.Error(), c.want)) {
			t.Errorf("%s: got %v, want %q", c.name, err, c.want)
		}
	}
}
