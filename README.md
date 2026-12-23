# HSK 4 Chinese Lessons

A small static website of ongoing Mandarin Chinese HSK Level 4 practice lessons, hosted on GitHub Pages:

- Site: https://tzpca.github.io/hsk4-chinese-lessons/
- Chapter 1: https://tzpca.github.io/hsk4-chinese-lessons/lesson.html?chapter=01
  (the old URL https://tzpca.github.io/hsk4-chinese-lessons/lessons/chapter-01.html still works and redirects there)

Each lesson page gives, for every word: simplified characters, pinyin with tone marks, part of speech, English meaning, usage notes and common patterns, 2–3 example sentences (characters, pinyin, English), followed by practice exercises with collapsible answer keys.

## How it works

- All chapter content lives in JSON files under `data/`. `data/index.json` is the chapter manifest (the ordered list of chapters plus the home-page text), and each chapter has its own file, e.g. `data/chapters/chapter-01.json`.
- `index.html` (home page) and `lesson.html` (the single lesson page, `lesson.html?chapter=NN`) are HTML shells. Plain JavaScript in the browser (`assets/common.js`, `assets/index.js`, `assets/lesson.js`) fetches the JSON and builds the page.
- There is no build step, framework or backend. GitHub Pages serves the files as-is.
- Because the pages load JSON with `fetch()`, opening the HTML files directly from disk (`file://`) will not show the content. To preview locally, start a static server from the repository root and open http://localhost:8000/ :

  ```bash
  python3 -m http.server 8000
  ```

See [DESIGN.md](DESIGN.md) for the architecture and the full JSON schema.

## Structure

```
.
├── index.html                  # Home shell; rendered by assets/index.js
├── lesson.html                 # Single reusable lesson page: lesson.html?chapter=01
├── assets/
│   ├── style.css               # Shared stylesheet (reading layout, word cards, examples, answers)
│   ├── common.js               # Shared helpers: fetch JSON, rich-text rendering, DOM builder
│   ├── index.js                # Renders the home page from data/
│   └── lesson.js               # Renders one chapter from data/chapters/chapter-XX.json
├── data/
│   ├── index.json              # Chapter manifest (ordered list of chapters + site text)
│   └── chapters/
│       ├── chapter-01.json     # Chapter 1: Planning, Time & Certainty
│       └── _template.json      # Blank chapter template (JSON authoring aid; not linked)
├── lessons/
│   └── chapter-01.html         # Redirect stub to ../lesson.html?chapter=01 (old links keep working)
├── .nojekyll                   # Serve files as-is on GitHub Pages (no Jekyll processing)
├── DESIGN.md                   # Architecture, JSON schema reference, conventions, rationale
└── README.md
```

## Adding a new chapter

1. Copy the template: `cp data/chapters/_template.json data/chapters/chapter-02.json`. Set `"id": "02"` and fill in the title, words and exercises (replace every placeholder).
2. Add the chapter to the `"chapters"` list in `data/index.json`:
   ```json
   { "id": "02", "file": "chapters/chapter-02.json" }
   ```
   The order of this list is the display order on the home page and the previous/next order between lessons. The home-page card, word chips, table of contents, subtitle and previous/next links are all generated from the data.
3. Check that the JSON is valid, e.g.:
   ```bash
   python3 -m json.tool data/chapters/chapter-02.json
   python3 -m json.tool data/index.json
   ```
4. Commit and push to `main`:
   ```bash
   git add .
   git commit -m "Add Chapter 2"
   git push origin main
   ```
5. GitHub Pages redeploys automatically from `main` (root `/`), usually within a minute. The new chapter is then at `lesson.html?chapter=02`.

## Editing a chapter

Edit its `data/chapters/chapter-XX.json` file only, then commit and push. The home page, table of contents, subtitle, navigation and footer update automatically.

## Conventions

- Chapter IDs are zero-padded strings with at least two digits (`"01"`, `"02"`, … `"10"`). The file is `chapter-<id>.json`, and the URL is `lesson.html?chapter=<id>`. An unpadded `?chapter=1` is treated as `01`.
- Displayed labels drop the padding: "Chapter 1 · Title" on cards, "Chapter 1: Title" as the lesson heading, "Chapter 1 · HSK Level 4" as the kicker.
- Exercise C is normally titled "C. Short dialogue"; headings are data, so a chapter may use e.g. "C. Short reading".
- The target word in an example sentence may optionally be bolded with a `{ "b": "…" }` segment. Chapter 1 leaves its examples unbolded.
- Inline formatting (pattern highlights, blanks, bold, Chinese spans) uses the structured rich-text format described in [DESIGN.md](DESIGN.md); never put HTML in the JSON.
