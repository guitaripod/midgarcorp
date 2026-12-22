package appstore

import (
	"encoding/json"
	"fmt"
	"slices"
	"strings"
	"testing"
)

func TestVersionOlder(t *testing.T) {
	cases := []struct {
		a, b string
		want bool
	}{
		{"4.3.0", "5.0.0", true},
		{"5.0.0", "4.3.0", false},
		{"4.9.2", "4.10.1", true},
		{"5.0.0", "5.0.0", false},
		{"5.0.1", "5.0", false},
	}
	for _, c := range cases {
		if got := versionOlder(c.a, c.b); got != c.want {
			t.Errorf("versionOlder(%q, %q) = %v, want %v", c.a, c.b, got, c.want)
		}
	}
}

func TestNewestSeen(t *testing.T) {
	cases := []struct{ name, committed, refreshed, want string }{
		{"the last refresh is behind the committed facts", "1.8.1", "1.8.0", "1.8.1"},
		{"the last refresh is ahead", "5.2.0", "5.3.0", "5.3.0"},
		{"an app never refreshed", "1.0", "", "1.0"},
		{"the same release", "2.1", "2.1", "2.1"},
	}
	for _, c := range cases {
		got := newestSeen(liveFacts{Version: c.committed, Price: "committed"}, liveFacts{Version: c.refreshed, Price: "refreshed"})
		if got.Version != c.want {
			t.Errorf("%s: newestSeen = %s, want %s", c.name, got.Version, c.want)
		}
	}
}

func TestUncachedAsksAnewEachTime(t *testing.T) {
	url := fmt.Sprintf(liveLookupURL, 1)
	first, second := uncached(url), uncached(url)
	if first == second || !strings.HasPrefix(first, url+"&") {
		t.Errorf("uncached gave %q, then %q", first, second)
	}
}

func TestLiveFactsFromTakesTheListingsOwnWords(t *testing.T) {
	facts := liveFactsFrom(&iTunesApp{
		TrackName:             "Pay Day: E-Invoice for Germany",
		Description:           "Germany is making e-invoices mandatory.\n",
		PrimaryGenreName:      "Business",
		LanguageCodes:         []string{"DE", "EN"},
		ContentAdvisoryRating: "4+",
		Version:               "1.4.0",
	})
	if facts.Name != "Pay Day: E-Invoice for Germany" || facts.Description != "Germany is making e-invoices mandatory." {
		t.Errorf("name and description = %q, %q", facts.Name, facts.Description)
	}
	if facts.Category != "Business" || facts.ContentRating != "4+" || !slices.Equal(facts.Languages, []string{"DE", "EN"}) {
		t.Errorf("category, rating and languages = %q, %q, %q", facts.Category, facts.ContentRating, facts.Languages)
	}
}

func TestLiveFactsLeaveOutWhatTheStoreLeftEmpty(t *testing.T) {
	raw, err := json.Marshal(liveFactsFrom(&iTunesApp{Version: "1.0"}))
	if err != nil {
		t.Fatal(err)
	}
	var fields map[string]any
	if err := json.Unmarshal(raw, &fields); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"name", "description", "category", "languages", "contentRating", "releaseNotes"} {
		if _, ok := fields[name]; ok {
			t.Errorf("%s is written although the store left it empty, so it would blank the committed value", name)
		}
	}
}

func TestSplitSentences(t *testing.T) {
	cases := []struct {
		name string
		text string
		want []string
	}{
		{"two sentences", "Flags and capitals. Learn them all!", []string{"Flags and capitals.", "Learn them all!"}},
		{"abbreviation inside a word", "You wake at 3 a.m. The dream fades.", []string{"You wake at 3 a.m.", "The dream fades."}},
		{"abbreviation before a lowercase word", "Wake at 3 a.m. and speak. Then sleep.", []string{"Wake at 3 a.m. and speak.", "Then sleep."}},
		{"dotted brand name", "Synced lyrics and Last.fm scrobbling. Gapless too.", []string{"Synced lyrics and Last.fm scrobbling.", "Gapless too."}},
		{"closing quote after the terminator", `It says "hello." Then it waits.`, []string{`It says "hello."`, "Then it waits."}},
		{"repeated terminators", "Really?! Yes...", []string{"Really?!", "Yes..."}},
		{"bullet list after a terminator", "Track your habits.\n• Fast sync.\n• Simple.", []string{"Track your habits.", "• Fast sync.", "• Simple."}},
		{"line break before a lowercase line", "Ends here.\nlowercase start.", []string{"Ends here.", "lowercase start."}},
		{"trailing fragment without a terminator", "One sentence. A fragment", []string{"One sentence."}},
		{"empty", "", nil},
	}
	for _, c := range cases {
		if got := splitSentences(c.text); !slices.Equal(got, c.want) {
			t.Errorf("%s: splitSentences(%q) = %q, want %q", c.name, c.text, got, c.want)
		}
	}
}

func TestMapDeviceTosPlatform(t *testing.T) {
	cases := []struct {
		name string
		app  iTunesApp
		want []string
	}{
		{"iPhone app that also runs on iPad", iTunesApp{SupportedDevices: []string{"iPhone17-iPhone17", "iPadAir4-iPadAir4"}}, []string{"iPhone", "iPad"}},
		{"universal purchase with Mac and Watch", iTunesApp{SupportedDevices: []string{"MacDesktop-MacDesktop", "Watch4-Watch4", "iPadPro-iPadPro", "iPhone16-iPhone16"}}, []string{"iPhone", "iPad", "Mac", "Apple Watch"}},
		{"Apple TV record", iTunesApp{SupportedDevices: []string{"AppleTV4K-AppleTV4K"}}, []string{"Apple TV"}},
		{"Mac record", iTunesApp{Kind: "mac-software", SupportedDevices: []string{"MacDesktop-MacDesktop"}}, []string{"Mac"}},
		{"no devices, screenshots only", iTunesApp{ScreenshotURLs: []string{"a.png"}}, []string{"iPhone"}},
		{"nothing known", iTunesApp{}, []string{"iPhone", "iPad"}},
	}
	for _, c := range cases {
		if got := mapDeviceTosPlatform(c.app); !slices.Equal(got, c.want) {
			t.Errorf("%s: mapDeviceTosPlatform = %v, want %v", c.name, got, c.want)
		}
	}
}
