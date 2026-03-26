# CLAUDE.md — CREDITUYO RFP Evaluator

## Project Overview

This is a **vendor evaluation form SPA** (single-page application) for **CREDITUYO**, a credit lending platform project by Transfercredito S.A. (Ecuador). The tool helps CREDITUYO assess technology vendors across six service categories required for the fintech platform.

The entire application is a **single self-contained `index.html` file** — no build process, no dependencies, no server required.

---

## Repository Structure

```
credituyo-rfp/
└── index.html    # The entire application (738 lines, ~43 KB)
```

There are no other source files, config files, or directories beyond `.git/`.

---

## Technology Stack

| Concern      | Solution                                 |
|--------------|------------------------------------------|
| Markup       | HTML5 (embedded in `index.html`)         |
| Styles       | CSS3 with custom properties (embedded)   |
| Logic        | Vanilla JavaScript ES6 (embedded)        |
| Fonts        | Google Fonts CDN (Sora, DM Mono)         |
| Build tool   | None                                     |
| Package mgr  | None                                     |
| Frameworks   | None                                     |
| Testing      | None                                     |

---

## Running Locally

Open directly in any modern browser:

```bash
open index.html
# or serve via HTTP:
python -m http.server 8080
# then visit http://localhost:8080
```

No installation, no environment variables, no Docker needed.

---

## Build / Test / Lint Commands

**None exist.** There is no build step, no test suite, and no linter configured.

Manual verification: open `index.html` in a browser and exercise all form steps.

---

## `index.html` Internal Structure

The file is organized into three logical blocks:

### 1. HTML + Embedded CSS (lines 1–208)

CSS custom properties (design tokens) defined at `:root`:

```css
:root {
  --bg: #0a0f1e;
  --surface: #0f1830;
  --accent: #00d4a0;
  --text: #e8eaf6;
  --muted: #7986a3;
  --border: #1e2d4f;
  --danger: #ff4d4d;
  --radius: 12px;
}
```

Key UI sections:
- `.header-band` — project title, logo, metadata
- `.steps` — step indicator bar (hidden on mobile via media query ≤600px)
- `#step-0` — vendor identification form (first step)
- `#criteriaSteps` — dynamically generated evaluation sections
- `#step-review` — summary review screen
- `.success-screen` — post-submission confirmation
- `.nav-bar` — Previous/Next navigation buttons

### 2. Data Model — `CATS` object (lines ~347–470)

Central data structure defining the six vendor categories:

| Key     | Category Name                            | Sections | Criteria |
|---------|------------------------------------------|----------|----------|
| `core`  | Core Lending Platform                    | 4        | 14       |
| `kyc`   | KYC / Biometrics / Digital Signature     | 3        | 11       |
| `buro`  | Credit Bureau                            | 3        | 8        |
| `fraud` | Fraud Detection / Anti-fraud Engine      | 4        | 11       |
| `cloud` | Cloud Infrastructure                     | 3        | 8        |
| `ux`    | App / Web / UX Development               | 3        | 10       |

Each criterion has:
- `id` — unique string key (e.g., `"core_api_rest"`)
- `name` — display label (Spanish)
- `hint` — explanatory text (Spanish)
- `weight` — importance percentage (number)
- `mandatory` — `"yes"` or `"no"`

### 3. JavaScript Logic (lines ~473–735)

Key functions and their responsibilities:

| Function             | Purpose                                                |
|----------------------|--------------------------------------------------------|
| `onCategoryChange()` | Switches active category; regenerates form sections    |
| `buildCriteriaSteps()` | Dynamically builds evaluation section DOM nodes      |
| `setYN(id, val)`     | Records yes/no response for mandatory criteria         |
| `setScore(id, val)`  | Records 0–5 score for optional criteria                |
| `setNote(id, val)`   | Captures textarea explanation for any criterion        |
| `buildSteps()`       | Renders the step indicator UI                          |
| `jumpTo(n)`          | Navigates to an arbitrary step                         |
| `goStep(dir)`        | Handles form advancement/validation and submission     |
| `buildReview()`      | Generates the summary review screen                    |
| `downloadJSON()`     | Exports all answers to a JSON file download            |

---

## Form Flow

1. **Step 0** — Vendor identification: company, country, contact, email, category, references, price. Category selection regenerates all subsequent steps.
2. **Steps 1–N** — One step per section in the selected category. Each criterion shows either:
   - **Mandatory** (`mandatory: "yes"`): Yes/No buttons + evidence textarea
   - **Optional** (`mandatory: "no"`): 0–5 slider + description textarea
3. **Review step** — Read-only summary of all answers with score breakdown.
4. **Export** — `downloadJSON()` saves a structured JSON file.

---

## State Management

All form state lives in a single in-memory object `answers`:

```js
answers = {
  "criterion_id": {
    score: 0-5 | null,
    mandatory_pass: "pass" | "fail" | null,
    note: "string"
  },
  ...
}
```

**There is no persistence.** If the user closes the tab, all data is lost. Vendors must export JSON before closing.

---

## JSON Export Format

```json
{
  "_meta": {
    "form_version": "1.0",
    "credituyo_tool": "CREDITUYO_Evaluador_Proveedores.html",
    "generated_at": "ISO 8601 timestamp",
    "instructions": "..."
  },
  "provider_info": {
    "company": "...",
    "country": "...",
    "contact_name": "...",
    "email": "...",
    "category": "buro|core|kyc|fraud|cloud|ux",
    "references": "...",
    "price": "..."
  },
  "criteria_scores": {
    "criterion_id": {
      "score": "0-5 or null",
      "mandatory_pass": "pass|fail|null",
      "note": "text"
    }
  }
}
```

---

## Conventions & Guidelines for AI Assistants

### Language
All UI text (labels, hints, headings, buttons) is in **Spanish**. Maintain Spanish when editing or adding any user-visible content.

### Single-file constraint
Keep everything in `index.html`. Do **not** split CSS into a separate `.css` file or JavaScript into a separate `.js` file unless explicitly requested — portability as a single file is a deliberate design goal.

### CSS conventions
- Use the existing CSS custom properties defined in `:root` for all colors, radii, and fonts.
- Do not introduce new hardcoded color values; map new elements to existing tokens.
- Class naming is BEM-inspired (`.rating-card`, `.form-section`, `.btn-primary`). Follow this pattern.

### JavaScript conventions
- Vanilla JS only — no libraries or imports.
- DOM manipulation via `innerHTML` and `appendChild` is the established pattern; continue using it.
- Use `onclick` inline handlers consistent with the rest of the file.
- `answers` is the single source of truth; update it before any DOM changes that reflect state.

### Adding new evaluation categories
1. Add a new key to `CATS` with the same shape as existing categories (`label`, `sections[]`, each section has `id`, `name`, `criteria[]`).
2. Add an `<option>` to the category `<select>` in step 0.
3. No other changes required — `buildCriteriaSteps()` is data-driven.

### Adding new criteria to an existing category
1. Append a new criterion object to the appropriate `section.criteria[]` array in `CATS`.
2. Set `mandatory: "yes"` for pass/fail requirements; `mandatory: "no"` for scored items.
3. Weights across all criteria in a category should sum to a meaningful total (currently not strictly enforced, but keep proportional).

### Modifying the scoring scale
The 0–5 scale is rendered by `buildCriteriaSteps()` as inline radio-style score buttons. If changing the scale, update both the rendering loop and the `setScore()` function, and document the change in `_meta.form_version`.

### Accessibility
The project targets WCAG-aligned contrast ratios using its dark theme. When adding new UI elements:
- Use semantic HTML elements (`<button>`, `<label>`, `<fieldset>` where appropriate).
- Maintain visible focus states.

---

## Known Limitations

- No server-side component; all data is client-side only.
- No input sanitization beyond `required` HTML attributes.
- No automated tests.
- No Content Security Policy header (inline scripts are used throughout).
- Form is publicly accessible if hosted without authentication.

---

## Git Branching

Development branch: `claude/add-claude-documentation-uuJxs`

The repository has a single initial commit (`036f5fb`) from an upload. When making changes, commit to the development branch and push with:

```bash
git push -u origin claude/add-claude-documentation-uuJxs
```
