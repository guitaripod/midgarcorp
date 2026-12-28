package appstore

import (
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"sort"
	"strconv"
	"strings"
	"time"
	"unicode"
)

const (
	developerID = "1484270247"
	apiURL      = "https://itunes.apple.com/lookup?id=%s&entity=software&limit=200&country=us"
)

type iTunesResponse struct {
	Results []iTunesApp `json:"results"`
}

type iTunesApp struct {
	TrackID                   int      `json:"trackId"`
	TrackName                 string   `json:"trackName"`
	TrackViewURL              string   `json:"trackViewUrl"`
	Price                     float64  `json:"price"`
	Description               string   `json:"description"`
	PrimaryGenreName          string   `json:"primaryGenreName"`
	ArtworkURL512             string   `json:"artworkUrl512"`
	ArtworkURL100             string   `json:"artworkUrl100"`
	Kind                      string   `json:"kind"`
	ReleaseDate               string   `json:"releaseDate"`
	Version                   string   `json:"version"`
	CurrentVersionReleaseDate string   `json:"currentVersionReleaseDate"`
	ReleaseNotes              string   `json:"releaseNotes"`
	MinimumOsVersion          string   `json:"minimumOsVersion"`
	AverageUserRating         float64  `json:"averageUserRating"`
	UserRatingCount           int      `json:"userRatingCount"`
	SupportedDevices          []string `json:"supportedDevices"`
	LanguageCodes             []string `json:"languageCodesISO2A"`
	ContentAdvisoryRating     string   `json:"contentAdvisoryRating"`
	IPadScreenshotURLs        []string `json:"ipadScreenshotUrls"`
	ScreenshotURLs            []string `json:"screenshotUrls"`
}

type App struct {
	ID           string   `json:"id"`
	Name         string   `json:"name"`
	Tagline      string   `json:"tagline"`
	Description  string   `json:"description"`
	Platforms    []string `json:"platforms"`
	Category     string   `json:"category"`
	Price        string   `json:"price"`
	AppStoreURL  string   `json:"appStoreUrl"`
	Icon         string   `json:"icon"`
	PrimaryColor string   `json:"primaryColor"`
	Features     []string `json:"features"`
	ReleaseDate  string   `json:"releaseDate"`
}

type AppsData struct {
	Apps []App `json:"apps"`
}

// companionEditions maps a separate App Store record that is really another platform's build of
// an app already listed here, to the track id of the entry that represents it. The developer-wide
// iTunes lookup returns every record, so without this a Mac or visionOS edition gets its own card
// alongside the app it belongs to. The primary entry advertises the extra platform instead.
var companionEditions = map[int]int{
	6789594504: 6787493695, // Flaccy for Mac -> Flaccy
}

var appEnhancements = map[int]struct {
	ID           string
	Tagline      string
	Description  string
	PrimaryColor string
	Features     []string
	Platforms    []string
}{
	6779927672: {
		ID:           "payday",
		Tagline:      "ZUGFeRD & XRechnung E-Invoices on iPhone",
		PrimaryColor: "#22C55E",
		Features: []string{
			"ZUGFeRD hybrid e-invoices",
			"XRechnung export, checked before you share",
			"Real EN 16931 VAT engine",
		},
	},
	6705124497: {
		ID:           "solar-beam",
		Tagline:      "The whole of space, from where you stand",
		PrimaryColor: "#F59E0B",
		Description:  "A map of the night sky over you, moved by hand, with every launch and eclipse on its way, the asteroids passing right now and the James Webb Space Telescope's pictures at their true places among the stars. Free to download, with optional Premium.",
		Features: []string{
			"Live map of the night sky",
			"Countdowns to launches and eclipses",
			"Every asteroid passing this week",
			"Webb's pictures and NASA's Picture of the Day",
		},
		Platforms: []string{"iPhone", "iPad", "Mac", "Apple TV", "Vision Pro"},
	},
	6736581403: {
		ID:           "double-kick",
		Tagline:      "Understand Any Menu, Anywhere",
		PrimaryColor: "#DC2626",
		Features: []string{
			"Instant menu translation",
			"Dietary restriction alerts",
			"Cuisine insights",
		},
	},
	6727000827: {
		ID:           "psywave",
		Tagline:      "AI-Powered Playlist Generation",
		PrimaryColor: "#8B5CF6",
		Features: []string{
			"ML-powered music analysis",
			"Mood-based playlist generation",
			"Apple Music integration",
		},
	},
	6661019277: {
		ID:           "dream-eater",
		Tagline:      "Voice Dream Journal",
		PrimaryColor: "#8B7CF6",
		Features: []string{
			"Voice capture that works offline",
			"The real moon and sky on every dream",
			"Readings that ask, not tell",
		},
	},
	1523538855: {
		ID:           "master-of-inventory",
		Tagline:      "Warranty and Claim Tracker",
		PrimaryColor: "#10B981",
		Features: []string{
			"Warranty and return reminders",
			"Receipt scanning on your device",
			"One-tap claim pack",
		},
	},
	1484270248: {
		ID:           "master-of-flags",
		Tagline:      "Learn Flags & Capitals",
		PrimaryColor: "#EF4444",
		Features: []string{
			"Flags and capitals, six regions",
			"Daily Challenge and streaks",
			"iPhone, iPad, Mac, Apple TV and Watch",
		},
	},
	6751730339: {
		ID:           "pixiepocket",
		Tagline:      "Create AI Images in Your Pocket",
		PrimaryColor: "#EC4899",
		Features: []string{
			"14 one-tap edits, from headshots to old-photo restores",
			"Standard on Nano Banana 3, up to 4K, and Max on GPT Image 2.6",
			"Edit packs that never expire, or Plus for 15 edits a week",
		},
	},
	6746733380: {
		ID:           "app-of-the-dead-afterlife",
		Tagline:      "Learn Afterlife Beliefs",
		PrimaryColor: "#7C3AED",
		Features: []string{
			"Local MLX LLM technology for offline AI",
			"Gamified learning with XP and achievements",
			"Interactive quizzes on world religions",
		},
	},
	6777952645: {
		ID:           "psybeam",
		Tagline:      "Hold Up Your Phone and Talk",
		Description:  "A real-time voice interpreter for travel. Hold your button and speak — it says it out loud in their language. The person across from you never touches the screen.",
		PrimaryColor: "#06B6D4",
		Features: []string{
			"Real-time voice-to-voice in 20+ languages",
			"Two thumb buttons — run both sides from one phone",
			"No account or subscription to start",
		},
	},
	6784940198: {
		ID:           "embr",
		Tagline:      "The Twitch Client Your iPhone Deserves",
		PrimaryColor: "#9147FF",
		Features: []string{
			"Native player with PiP & background audio",
			"Real-time chat with 7TV, BTTV & FFZ emotes",
			"Browse as a guest, sign in for Following",
		},
	},
	6787493695: {
		ID:           "flaccy",
		Tagline:      "The Player for the Music You Own",
		PrimaryColor: "#FF4D6D",
		Features: []string{
			"Gapless FLAC playback with quality badges",
			"A real equalizer with a setting per output",
			"Last.fm scrobbling, charts & Year in Music",
		},
		Platforms: []string{"iPhone", "Apple Watch", "Mac", "Apple TV"},
	},
	6785542220: {
		ID:           "helia",
		Tagline:      "The Honest Solar Coach",
		PrimaryColor: "#F5A623",
		Features: []string{
			"A live sunburn budget tuned to your skin",
			"Real-time local UV & a safe-exposure timer",
			"Circadian, vitamin-D & mood coaching",
		},
		Platforms: []string{"iPhone"},
	},
	6822066419: {
		ID:           "crucible",
		Tagline:      "Plex, Done Right on iPhone, iPad and Apple TV",
		PrimaryColor: "#F97316",
		Features: []string{
			"Search in your own words, and play the scene it finds",
			"Skip filler, recaps and intros, and blur what would spoil",
			"Open source, with a built-in demo to try first",
		},
		Platforms: []string{"iPhone", "iPad", "Apple TV"},
	},
	6791660932: {
		ID:           "tailscode",
		Tagline:      "The Remote for Your Coding Agents",
		PrimaryColor: "#546BFF",
		Features: []string{
			"Drive Claude Code & opencode from your phone",
			"Point-to-point over your own Tailscale network",
			"Watch the turn land on your Lock Screen",
		},
		Platforms: []string{"iPhone", "iPad", "Mac"},
	},
	6787688416: {
		ID:           "living-dex",
		Tagline:      "Birds, Plants, Bugs & Fungi, Named",
		PrimaryColor: "#22C55E",
		Features: []string{
			"Names any bird, bug, plant or mushroom",
			"Real rarity for where you are",
			"A Nearby Dex of what lives around you",
		},
		Platforms: []string{"iPhone"},
	},
}

func FetchData() error {
	fmt.Println("Fetching latest App Store data...")
	fmt.Println("Fetching data from iTunes Search API...")

	apps, err := fetchAppStoreData()
	if err != nil {
		return fmt.Errorf("failed to fetch app store data: %w", err)
	}

	if len(apps) < len(appEnhancements) {
		fmt.Printf("⚠️  iTunes returned only %d apps (expected ≥%d) — keeping existing apps.json untouched.\n",
			len(apps), len(appEnhancements))
		return nil
	}

	fmt.Printf("Found %d apps\n", len(apps))

	// Sort apps by predefined order
	sortOrder := []string{
		"solar-beam",
		"sforesight",
		"double-kick",
		"psywave",
		"dream-eater",
		"master-of-inventory",
		"master-of-flags",
		"app-of-the-dead-afterlife",
		"pixiepocket",
		"embr",
	}

	sort.Slice(apps, func(i, j int) bool {
		iIndex := indexOf(sortOrder, apps[i].ID)
		jIndex := indexOf(sortOrder, apps[j].ID)
		if iIndex == -1 && jIndex == -1 {
			return false
		}
		if iIndex == -1 {
			return false
		}
		if jIndex == -1 {
			return true
		}
		return iIndex < jIndex
	})

	// Write data
	appsData := AppsData{Apps: apps}
	dataPath := filepath.Join("src", "data", "apps.json")

	// Ensure directory exists
	if err := os.MkdirAll(filepath.Dir(dataPath), 0755); err != nil {
		return fmt.Errorf("failed to create directory: %w", err)
	}

	// Marshal to JSON
	jsonData, err := json.MarshalIndent(appsData, "", "  ")
	if err != nil {
		return fmt.Errorf("failed to marshal data: %w", err)
	}

	// Write file
	if err := os.WriteFile(dataPath, append(jsonData, '\n'), 0644); err != nil {
		return fmt.Errorf("failed to write file: %w", err)
	}

	fmt.Printf("✓ Successfully updated %s\n", dataPath)
	fmt.Println("Apps updated:")
	for _, app := range apps {
		fmt.Printf("  - %s (%s)\n", app.Name, app.Price)
	}

	if n, err := refreshLiveFacts(); err != nil {
		fmt.Printf("⚠️  Could not refresh landing-live.json: %v\n", err)
	} else if n > 0 {
		fmt.Printf("✓ Refreshed live store facts for %d landing page(s)\n", n)
	}

	fmt.Println("✓ App Store data updated successfully")
	return nil
}

func fetchAppStoreData() ([]App, error) {
	body, err := getWithRetry(uncached(fmt.Sprintf(apiURL, developerID)))
	if err != nil {
		return nil, err
	}

	var iTunesResp iTunesResponse
	if err := json.Unmarshal(body, &iTunesResp); err != nil {
		return nil, err
	}

	if len(iTunesResp.Results) == 0 {
		return nil, fmt.Errorf("no apps found for developer")
	}

	// First result is developer info, rest are apps
	iTunesApps := iTunesResp.Results[1:]

	apps := make([]App, 0, len(iTunesApps))
	companions := make(map[int]iTunesApp, len(companionEditions))
	for _, iTunesApp := range iTunesApps {
		if primary, isCompanion := companionEditions[iTunesApp.TrackID]; isCompanion {
			fmt.Printf("skipping %s (%d) — companion edition of %d\n",
				iTunesApp.TrackName, iTunesApp.TrackID, primary)
			companions[primary] = iTunesApp
			continue
		}
		app := transformiTunesApp(iTunesApp)
		if companion, ok := companions[iTunesApp.TrackID]; ok {
			for _, platform := range mapDeviceTosPlatform(companion) {
				if !slices.Contains(app.Platforms, platform) {
					app.Platforms = append(app.Platforms, platform)
				}
			}
		}
		apps = append(apps, app)
	}

	return apps, nil
}

func transformiTunesApp(app iTunesApp) App {
	enhancement, hasEnhancement := appEnhancements[app.TrackID]

	// Generate URL slug
	urlSlug := enhancement.ID
	if urlSlug == "" {
		urlSlug = strings.ToLower(app.TrackName)
		urlSlug = strings.ReplaceAll(urlSlug, " ", "-")
		urlSlug = strings.Map(func(r rune) rune {
			if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') || r == '-' {
				return r
			}
			return -1
		}, urlSlug)
	}

	// Extract clean description
	sentences := splitSentences(app.Description)
	cleanDesc := ""
	if len(sentences) >= 2 {
		cleanDesc = strings.Join(sentences[:2], " ")
	} else if len(sentences) == 1 {
		cleanDesc = sentences[0]
	}

	appStoreURL := canonicalStoreURL(app.TrackViewURL, urlSlug, app.TrackID)

	// Map platforms
	platforms := mapDeviceTosPlatform(app)

	// Determine price
	price := priceLabel(app.Price)

	// Choose icon
	icon := app.ArtworkURL512
	if icon == "" {
		icon = app.ArtworkURL100
	}

	// Build the app struct
	result := App{
		ID:          urlSlug,
		Name:        app.TrackName,
		Description: cleanDesc,
		Platforms:   platforms,
		Category:    app.PrimaryGenreName,
		Price:       price,
		AppStoreURL: appStoreURL,
		Icon:        icon,
		ReleaseDate: app.ReleaseDate,
	}

	// Apply enhancements
	if hasEnhancement {
		result.Tagline = enhancement.Tagline
		result.PrimaryColor = enhancement.PrimaryColor
		result.Features = enhancement.Features
		if enhancement.Description != "" {
			result.Description = enhancement.Description
		}
		if len(enhancement.Platforms) > 0 {
			result.Platforms = enhancement.Platforms
		}
	} else {
		result.Tagline = "Innovative app for Apple platforms"
		if len(sentences) > 0 && len(sentences[0]) <= 60 {
			result.Tagline = sentences[0]
		}
		result.PrimaryColor = "#3B82F6"
		result.Features = []string{}
	}

	return result
}

func mapDeviceTosPlatform(app iTunesApp) []string {
	if app.Kind == "mac-software" {
		return []string{"Mac"}
	}

	var platforms []string
	for _, family := range deviceFamilies {
		if slices.ContainsFunc(app.SupportedDevices, func(device string) bool {
			return strings.Contains(device, family.marker)
		}) {
			platforms = append(platforms, family.platform)
		}
	}
	if len(platforms) > 0 {
		return platforms
	}

	if len(app.IPadScreenshotURLs) > 0 {
		platforms = append(platforms, "iPad")
	}
	if len(app.ScreenshotURLs) > 0 {
		platforms = append(platforms, "iPhone")
	}
	if len(platforms) > 0 {
		return platforms
	}

	return []string{"iPhone", "iPad"}
}

// / deviceFamilies maps a supportedDevices marker to the platform it stands for. An iOS
// / record lists every family it reaches (a universal purchase with a Mac or Watch app
// / reports MacDesktop or Watch beside the iPhones and iPads), so the platforms are the
// / union of the families found, in this order.
var deviceFamilies = []struct {
	marker   string
	platform string
}{
	{"iPhone", "iPhone"},
	{"iPad", "iPad"},
	{"MacDesktop", "Mac"},
	{"AppleTV", "Apple TV"},
	{"Watch", "Apple Watch"},
}

// / uncached makes a lookup address nobody has asked for before. Apple's edge servers each keep an
// / answer for a day, so the plain address can still name the release before the one on the store.
func uncached(url string) string {
	return fmt.Sprintf("%s&fresh=%d", url, time.Now().UnixNano())
}

// / getWithRetry retries transient failures from the iTunes lookup API, which
// / intermittently returns 5xx or truncated result sets.
func getWithRetry(url string) ([]byte, error) {
	client := &http.Client{Timeout: 30 * time.Second}
	var lastErr error

	for attempt := 1; attempt <= 3; attempt++ {
		if attempt > 1 {
			backoff := time.Duration(attempt*attempt) * time.Second
			fmt.Printf("  ⏳ Retry %d/3 in %v...\n", attempt, backoff)
			time.Sleep(backoff)
		}

		resp, err := client.Get(url)
		if err != nil {
			lastErr = err
			continue
		}

		body, err := io.ReadAll(resp.Body)
		resp.Body.Close()
		if err != nil {
			lastErr = err
			continue
		}

		if resp.StatusCode == http.StatusOK {
			return body, nil
		}
		lastErr = fmt.Errorf("iTunes API responded with %d", resp.StatusCode)
		if resp.StatusCode < 500 && resp.StatusCode != http.StatusTooManyRequests {
			return nil, lastErr
		}
	}

	return nil, lastErr
}

// / splitSentences breaks store copy into sentences. A sentence ends at a terminator
// / (after any closing quotes or brackets) that is followed by the end of the text or by
// / whitespace and a capital, digit or opening quote, so "3 a.m. and" and "Last.fm" stay
// / inside the sentence that holds them.
func splitSentences(text string) []string {
	runes := []rune(text)
	var sentences []string
	start := 0
	for i := 0; i < len(runes); i++ {
		if !strings.ContainsRune(".!?", runes[i]) {
			continue
		}
		end := i + 1
		for end < len(runes) && strings.ContainsRune(".!?\"'”’)", runes[end]) {
			end++
		}
		if !endsSentence(runes, end) {
			continue
		}
		if sentence := strings.TrimSpace(string(runes[start:end])); sentence != "" {
			sentences = append(sentences, sentence)
		}
		start = end
		i = end - 1
	}
	return sentences
}

// / endsSentence reports whether the text after a terminator closes the sentence: nothing
// / but whitespace is left, a line break follows, or whitespace leads into a capital, digit,
// / opening quote or bullet.
func endsSentence(runes []rune, at int) bool {
	next := at
	for next < len(runes) && unicode.IsSpace(runes[next]) {
		if runes[next] == '\n' {
			return true
		}
		next++
	}
	if next == len(runes) {
		return true
	}
	if next == at {
		return false
	}
	r := runes[next]
	return unicode.IsUpper(r) || unicode.IsDigit(r) || strings.ContainsRune("\"“'‘(•·-–—*", r)
}

func indexOf(slice []string, item string) int {
	for i, v := range slice {
		if v == item {
			return i
		}
	}
	return -1
}

func priceLabel(price float64) string {
	if price > 0 {
		return fmt.Sprintf("$%.2f", price)
	}
	return "Free"
}

// / liveFacts holds the store facts a landing page renders and the store alone decides: what the
// / listing is called, how it describes the app, its category, languages, age rating, version,
// / price and rating. They live in src/data/landing-live.json (Go-owned, regenerated every build)
// / and are overlaid on the slow-changing, hand-tuned src/data/landing-facts.json by
// / src/data/landing.ts, so a new App Store version or listing never needs a manual commit.
type liveFacts struct {
	Name                      string   `json:"name,omitempty"`
	Description               string   `json:"description,omitempty"`
	Category                  string   `json:"category,omitempty"`
	Languages                 []string `json:"languages,omitempty"`
	ContentRating             string   `json:"contentRating,omitempty"`
	Version                   string   `json:"version"`
	Price                     string   `json:"price"`
	Rating                    float64  `json:"rating"`
	RatingCount               int      `json:"ratingCount"`
	ReleaseDate               string   `json:"releaseDate,omitempty"`
	CurrentVersionReleaseDate string   `json:"currentVersionReleaseDate,omitempty"`
	MinimumOsVersion          string   `json:"minimumOsVersion,omitempty"`
	ReleaseNotes              string   `json:"releaseNotes,omitempty"`
}

const liveLookupURL = "https://itunes.apple.com/lookup?id=%d&country=us"

// / refreshLiveFacts rewrites src/data/landing-live.json from a per-app iTunes
// / lookup for every live landing page. An app whose lookup fails, or names an older
// / release than the newest one seen, keeps the facts of that release, so an API
// / hiccup never blanks a page or takes it back a version. An app that no longer has
// / a live landing page drops out of the file.
func refreshLiveFacts() (int, error) {
	factsPath := filepath.Join("src", "data", "landing-facts.json")
	raw, err := os.ReadFile(factsPath)
	if err != nil {
		return 0, err
	}
	var facts struct {
		Apps []struct {
			TrackID int    `json:"trackId"`
			Status  string `json:"status"`
			liveFacts
		} `json:"apps"`
	}
	if err := json.Unmarshal(raw, &facts); err != nil {
		return 0, err
	}

	livePath := filepath.Join("src", "data", "landing-live.json")
	previous := map[string]liveFacts{}
	if existing, err := os.ReadFile(livePath); err == nil {
		_ = json.Unmarshal(existing, &previous)
	}

	live := map[string]liveFacts{}
	updated := 0
	for _, a := range facts.Apps {
		if a.Status != "live" {
			continue
		}
		key := fmt.Sprintf("%d", a.TrackID)
		last := newestSeen(a.liveFacts, previous[key])
		it, err := lookupApp(a.TrackID)
		if err != nil {
			fmt.Printf("  ⚠️  keeping last-good facts for %d: %v\n", a.TrackID, err)
			live[key] = last
			continue
		}
		if versionOlder(it.Version, last.Version) {
			live[key] = last
			continue
		}
		live[key] = liveFactsFrom(it)
		updated++
	}

	out, err := json.MarshalIndent(live, "", "  ")
	if err != nil {
		return 0, err
	}
	if err := os.WriteFile(livePath, append(out, '\n'), 0644); err != nil {
		return 0, err
	}
	return updated, nil
}

// / liveFactsFrom takes from a store record what a landing page overlays. A field the store left
// / empty is dropped from the file, so the committed value stays instead of a blank.
func liveFactsFrom(it *iTunesApp) liveFacts {
	return liveFacts{
		Name:                      strings.TrimSpace(it.TrackName),
		Description:               strings.TrimSpace(it.Description),
		Category:                  it.PrimaryGenreName,
		Languages:                 it.LanguageCodes,
		ContentRating:             it.ContentAdvisoryRating,
		Version:                   it.Version,
		Price:                     priceLabel(it.Price),
		Rating:                    math.Round(it.AverageUserRating*100) / 100,
		RatingCount:               it.UserRatingCount,
		ReleaseDate:               it.ReleaseDate,
		CurrentVersionReleaseDate: it.CurrentVersionReleaseDate,
		MinimumOsVersion:          it.MinimumOsVersion,
		ReleaseNotes:              strings.TrimSpace(it.ReleaseNotes),
	}
}

// / newestSeen returns the facts of the newest release this repository holds for an app: the last
// / refresh's, unless there was none or the facts committed beside the screenshots are newer.
func newestSeen(committed, refreshed liveFacts) liveFacts {
	if refreshed.Version == "" || versionOlder(refreshed.Version, committed.Version) {
		return committed
	}
	return refreshed
}

// / versionOlder reports whether a is older than b, comparing each numeric
// / component so a stale App Store edge cache never moves a page backwards.
func versionOlder(a, b string) bool {
	as, bs := strings.Split(a, "."), strings.Split(b, ".")
	for i := 0; i < len(as) || i < len(bs); i++ {
		var x, y int
		if i < len(as) {
			x, _ = strconv.Atoi(strings.TrimSpace(as[i]))
		}
		if i < len(bs) {
			y, _ = strconv.Atoi(strings.TrimSpace(bs[i]))
		}
		if x != y {
			return x < y
		}
	}
	return false
}

// / lookupApp fetches a single app's current store metadata by track id.
func lookupApp(trackID int) (*iTunesApp, error) {
	body, err := getWithRetry(uncached(fmt.Sprintf(liveLookupURL, trackID)))
	if err != nil {
		return nil, err
	}
	var resp iTunesResponse
	if err := json.Unmarshal(body, &resp); err != nil {
		return nil, err
	}
	if len(resp.Results) == 0 {
		return nil, fmt.Errorf("no result for track id %d", trackID)
	}
	return &resp.Results[0], nil
}

// / canonicalStoreURL returns the bare US-storefront App Store link
// / (https://apps.apple.com/us/app/<slug>/id<n>) with every tracking parameter
// / (uo, mt, platform) stripped, so cards and landing pages link to a clean URL
// / instead of one Apple silently rewrites or that 404s on some devices.
func canonicalStoreURL(trackViewURL, slug string, trackID int) string {
	url := trackViewURL
	if url == "" {
		url = fmt.Sprintf("https://apps.apple.com/us/app/%s/id%d", slug, trackID)
	}
	url = strings.ReplaceAll(url, "https://apps.apple.com/app/", "https://apps.apple.com/us/app/")
	if i := strings.IndexByte(url, '?'); i != -1 {
		url = url[:i]
	}
	return url
}
