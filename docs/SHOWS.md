# Shows and case studies

Work pages are generated from one JSON file per show. Do not hand-edit `work.html`, `shows/*.html`, or `sitemap.xml`.

This repository is **public**. Never commit private information: personal phone numbers, home addresses, unreleased fees, private emails, passwords, unreleased set details, or anything a client has not already published.

Do not publish retired brand names or internal-only labels.

## Add or update a show

1. Copy the template below to `content/shows/<slug>.json`. The filename must match `slug`.
2. Put images in `assets/images/showcase/` or `assets/images/shows/<slug>/`. Use only images you have the right to publish.
3. Run image optimization:
   ```bash
   python3 scripts/optimize-images.py
   ```
4. Validate, then build:
   ```bash
   npm run check
   ```
   Validation fails on missing required fields, broken image paths, bad dates, duplicate slugs, or the forbidden name above.
5. Commit the JSON file, images, derived card images, and the generated HTML/sitemap.
6. Open a pull request. Do not merge to `main` until the owner has reviewed the Vercel preview.

To keep a show off the site, set `"draft": true`. Drafts are skipped by the index, case studies, galleries, and sitemap.

To update a show, edit its JSON file and run `npm run check` again.

## Required fields

- `slug` — lowercase kebab-case, same as the filename
- `artist`
- `title`

## Optional fields

Leave a field out, or use an empty array, when the fact is not verified. Empty sections are omitted from the page. Do not add placeholders, guesses, or “coming soon”.

| Field | Notes |
| --- | --- |
| `draft` | `true` hides the show |
| `caseStudy` | `true` generates `shows/<slug>.html` and links the index card there |
| `featured` / `featuredOrder` | Homepage Selected Work |
| `galleries` | `home`, `live-streaming`, `concert-films`, `steadicam` |
| `galleryOrder` | Order inside each gallery |
| `order` | Tie-breaker when two shows have no date, or the same date |
| `cardTitle`, `cardVenue`, `cardType` | Index card labels |
| `venue`, `city`, `venues` | Facts strip |
| `showDate` | `YYYY`, `YYYY-MM`, or `YYYY-MM-DD` |
| `showDateEnd` | Same formats, for a range |
| `showDateLabel` | Required when a date is set. This is the **show date**, not a publish date |
| `services` | Display labels |
| `types` | Filter keys: `live-stream`, `concert-film`, `touring-imag`, `steadicam` |
| `roleSummary` | Required for a published case study. One opening paragraph. |
| `sections` | Optional. `[{ "heading": "", "body": "" }]`. Use a heading specific to that show. Omit the array when one paragraph is enough. |
| `gear` | Array of strings |
| `crew` | `[{ "name": "", "role": "" }]` |
| `hero`, `heroAlt` | Repo-relative image path |
| `stills` | `[{ "src": "", "alt": "" }]` |
| `watch.url`, `watch.label`, `watch.embedUrl` | YouTube URLs embed automatically |
| `press` | `[{ "publication": "", "title": "", "url": "" }]` |
| `credits` | Array of strings |

Shows are ordered by show date, newest first. Undated shows follow dated ones.

A case study is for a show with enough verified material to say what the job was and what Emphasis did. Index-only shows stay on `work.html` and keep their existing watch link when one exists.

## Template

```json
{
  "slug": "artist-venue-or-title",
  "draft": true,
  "caseStudy": false,
  "featured": false,
  "order": 100,
  "galleries": [],
  "artist": "",
  "title": "",
  "cardTitle": "",
  "cardVenue": "",
  "cardType": "",
  "venue": "",
  "city": "",
  "showDate": "",
  "showDateLabel": "",
  "services": [],
  "types": [],
  "roleSummary": "",
  "sections": [],
  "gear": [],
  "crew": [],
  "hero": "",
  "heroAlt": "",
  "stills": [],
  "watch": {
    "label": "",
    "url": ""
  },
  "press": [],
  "credits": []
}
```

Use only facts already confirmed for publication. If a date, credit, or gear list is unknown, leave it empty.

## Writing

Write for production managers, directors, and artist managers. Plain, specific, and short.

- State each fact once in the page body. Each paragraph must add something the previous one did not.
- Do not use Challenge / Approach / Result headings. If the facts support only one paragraph, publish one paragraph. Do not pad.
- Do not restate the crew, gear, or services lists in prose, and do not list the same crew credit twice.
- No marketing adjectives, and no sentence that could describe a different show.
- Do not invent gear, crew, challenges, quotes, or numbers.
- Press link titles must be the article headline, not a description of the article.
- `npm run check` fails when two body blocks on a case study substantially overlap.

## Vercel

The project builds with `npm run build`, which validates the JSON and regenerates the index, case studies, galleries, and sitemap. Existing URLs stay in place: `work.html`, `press.html`, and the service pages.
