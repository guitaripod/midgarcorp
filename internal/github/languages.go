package github

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"sort"
	"sync"
	"time"
)

// / languageLangOf maps GitHub's language names to the ids the site's language marks use.
var languageLangOf = map[string]string{
	"Rust":       "rust",
	"Swift":      "swift",
	"Go":         "go",
	"C++":        "cpp",
	"Python":     "python",
	"C":          "c",
	"Lua":        "lua",
	"TypeScript": "typescript",
	"JavaScript": "javascript",
	"HTML":       "html",
	"Astro":      "astro",
}

// / A LanguageShare is one language a repository is written in, as a share of its code.
type LanguageShare struct {
	Lang  string  `json:"lang"`
	Label string  `json:"label"`
	Share float64 `json:"share"`
}

const (
	// / languageMixFloor is the share of a repo a second language needs before the site names it.
	languageMixFloor = 0.08
	// / languageMixMax caps how many languages one card shows.
	languageMixMax = 3
	// / languageMixWorkers bounds how many language lookups run at once.
	languageMixWorkers = 6
)

// / fillLanguages gives every project the languages it is written in, largest share first. A tool
// / can be more than one (unrager is a Rust CLI and a Swift app), and the card says so. The lookup
// / is one REST call per repo, so a failure leaves the project's GraphQL language alone.
func fillLanguages(token string, projects []Project) {
	client := &http.Client{Timeout: 20 * time.Second}
	slots := make(chan struct{}, languageMixWorkers)
	var wg sync.WaitGroup

	for i := range projects {
		wg.Add(1)
		go func(project *Project) {
			defer wg.Done()
			slots <- struct{}{}
			defer func() { <-slots }()

			if mix := repoLanguages(client, token, project.Name); len(mix) > 0 {
				project.Languages = mix
				project.Language = mix[0].Label
			}
		}(&projects[i])
	}
	wg.Wait()
}

// / repoLanguages returns one repo's language mix, or nil when the lookup fails.
func repoLanguages(client *http.Client, token, repo string) []LanguageShare {
	url := fmt.Sprintf("https://api.github.com/repos/%s/%s/languages", githubUsername, repo)
	request, err := http.NewRequest(http.MethodGet, url, nil)
	if err != nil {
		return nil
	}
	request.Header.Set("Authorization", "Bearer "+token)
	request.Header.Set("Accept", "application/vnd.github+json")
	request.Header.Set("User-Agent", "midgarcorp-static-site")

	response, err := client.Do(request)
	if err != nil {
		return nil
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return nil
	}
	body, err := io.ReadAll(response.Body)
	if err != nil {
		return nil
	}

	var bytes map[string]int
	if err := json.Unmarshal(body, &bytes); err != nil {
		return nil
	}

	total := 0
	for name, count := range bytes {
		if _, known := languageLangOf[name]; known {
			total += count
		}
	}
	if total == 0 {
		return nil
	}

	shares := map[string]float64{}
	for name, count := range bytes {
		if lang, known := languageLangOf[name]; known {
			shares[lang] = float64(count) / float64(total)
		}
	}
	return languageMix(shares)
}

// / languageMix names the lead language first, then any other over the floor, largest first.
func languageMix(shares map[string]float64) []LanguageShare {
	lead := ""
	for lang, share := range shares {
		if lead == "" || share > shares[lead] {
			lead = lang
		}
	}
	if lead == "" {
		return nil
	}

	mix := []LanguageShare{{Lang: lead, Label: labelOfLanguage(lead), Share: shareOf(shares, lead)}}
	rest := make([]string, 0, len(shares))
	for lang := range shares {
		if lang != lead && shares[lang] >= languageMixFloor {
			rest = append(rest, lang)
		}
	}
	sort.Slice(rest, func(i, j int) bool { return shares[rest[i]] > shares[rest[j]] })
	if len(rest) > languageMixMax-1 {
		rest = rest[:languageMixMax-1]
	}
	for _, lang := range rest {
		mix = append(mix, LanguageShare{Lang: lang, Label: labelOfLanguage(lang), Share: shareOf(shares, lang)})
	}
	return mix
}

func shareOf(shares map[string]float64, lang string) float64 {
	return float64(int(shares[lang]*1000+0.5)) / 1000
}

func labelOfLanguage(lang string) string {
	for name, id := range languageLangOf {
		if id == lang {
			return name
		}
	}
	return lang
}
