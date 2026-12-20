# HSK 4 Chinese Lessons

A small static website of ongoing Mandarin Chinese HSK Level 4 practice lessons, hosted on GitHub Pages:

- Site: https://tzpca.github.io/hsk4-chinese-lessons/
- Chapter 1: https://tzpca.github.io/hsk4-chinese-lessons/lessons/chapter-01.html

Each lesson page gives, for every word: simplified characters, pinyin with tone marks, part of speech, English meaning, usage notes and common patterns, 2–3 example sentences (characters, pinyin, English), followed by practice exercises with collapsible answer keys.

## Structure

```
.
├── index.html              # Home page: list of all chapters with their vocabulary
├── assets/
│   └── style.css           # Shared stylesheet (reading layout, word cards, examples, answers)
├── lessons/
│   ├── chapter-01.html     # Chapter 1: Planning, Time & Certainty
│   └── template.html       # Blank template for future chapters (not linked from the site)
├── .nojekyll               # Serve files as-is on GitHub Pages (no Jekyll processing)
└── README.md
```

## Adding a future lesson

1. Copy the template: `cp lessons/template.html lessons/chapter-02.html`
2. Fill in the chapter number, title, vocabulary sections and exercises (replace every `TODO`/placeholder).
3. Add the chapter to the list in `index.html` by copying the `<li class="chapter-card">` block, then updating the title, word chips and link (`lessons/chapter-02.html`). Optionally link the previous chapter to the new one in its bottom navigation.
4. Commit and push to `main`:
   ```bash
   git add .
   git commit -m "Add Chapter 02"
   git push origin main
   ```
5. GitHub Pages redeploys automatically from `main` (root `/`), usually within a minute.

To update an existing lesson, edit its `lessons/chapter-XX.html` and push the same way.
