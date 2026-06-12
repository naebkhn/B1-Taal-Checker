# B1-Taal Checker

A readability analysis tool for Dutch texts, built as a portfolio project. Paste any Dutch text and instantly see whether it meets the B1 language level recommended for government and public communication.

## The Problem

A large portion of government letters, policy documents, and official websites are written above the B1 language level — the level that roughly half of all Dutch adults read comfortably. This means millions of people receive information they cannot fully understand. The B1-Taal Checker makes the problem visible.

## Screenshot

> *(Screenshot placeholder — open `index.html` in a browser and paste the demo text to see the tool in action.)*

## Features

- **Sentence-level analysis** — sentences over 15 words are flagged as "long"; over 20 words as "too long". Color-coded underlines show problem areas at a glance.
- **Word-level analysis** — words with 4+ syllables or 12+ characters are marked as difficult. Hover any marked word for a tooltip explaining why.
- **Readability score (0–100)** — a weighted combination of average sentence length and percentage of difficult words, mapped to three levels: B1 (green), B2 (orange), C1 (red).
- **Animated score gauge** — an SVG arc animates from 0 to the final score with cubic ease-out, changing color with the level.
- **Count-up statistics** — sentence count, average length, percentage of difficult words, and longest sentence all count up from zero on reveal.
- **Staggered text reveal** — highlighted sentences fade in one by one so the eye can follow the analysis.
- **Concrete tips** — specific, numbered improvement suggestions (e.g., "Split sentence 3 — it has 28 words").
- **Demo text button** — loads a sample government text so visitors can immediately see the tool in action.
- **Constellation background** — a canvas-based particle animation that pauses when the browser tab is hidden (Page Visibility API).
- **Fully responsive** — works on mobile, tablet, and desktop.

## How to Run Locally

No build tools, no dependencies, no installation required.

1. Clone or download this repository.
2. Open `index.html` in any modern browser (Chrome, Firefox, Safari, Edge).

That's it. The app is entirely static.

```
B1 Taal Checker/
├── index.html          ← entry point
├── css/
│   └── style.css       ← all styling and animations
└── js/
    ├── analyzer.js     ← pure analysis logic (no DOM)
    └── ui.js           ← DOM rendering, canvas, animations
```

## Techniques Used

| Technique | Where |
|---|---|
| **Dutch syllable estimation** | `analyzer.js` — vowel cluster replacement algorithm. Dutch digraphs (`aa`, `oe`, `ij`, `ei`, etc.) are replaced with a single token before counting. |
| **Sentence splitting** | `analyzer.js` — regex with lookbehind to avoid splitting on abbreviations like `bijv.` and `etc.`. |
| **SVG arc gauge** | `ui.js` — `stroke-dasharray` / `stroke-dashoffset` technique for the circular progress indicator. |
| **Canvas constellation** | `ui.js` — O(n²/2) particle pair loop for connection lines; `requestAnimationFrame` for smooth 60fps rendering; Page Visibility API to pause when the tab is hidden. |
| **Count-up animation** | `ui.js` — cubic ease-out easing function using `performance.now()`. |
| **Stagger reveal** | `ui.js` — `setTimeout` offsets per sentence; CSS `opacity` transition. |
| **XSS prevention** | `ui.js` — all user-supplied text is HTML-escaped before being inserted into the DOM. |
| **Event delegation** | `ui.js` — a single `mouseover` listener on the text container handles tooltips for all highlighted words. |
| **DocumentFragment** | `ui.js` — marked text is assembled off-DOM in a fragment, then inserted in one operation to avoid repeated reflows. |
| **`prefers-reduced-motion`** | `style.css` — all animations are disabled for users who have this accessibility setting enabled. |

## B1 Language Level

B1 is the third level of the [Common European Framework of Reference for Languages (CEFR)](https://www.coe.int/en/web/common-european-framework-reference-languages). In the Netherlands, the national government has committed to writing all public-facing communications at B1 level. Research by Stichting Lezen & Schrijven estimates that 2.5 million Dutch adults have limited literacy, and another 5 million read at or below B1.

**Key B1 writing rules applied in this tool:**
- Maximum average sentence length: 15 words
- Avoid words with 4+ syllables where possible
- Prefer common, everyday vocabulary over technical jargon

## License

MIT — free to use, adapt, and include in your own portfolio.
