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
| `watch.url`, `watch.label`, `watch.embedUrl` | Optional watch link. A YouTube watch URL can still embed in the Watch section |
| `embed.url`, `embed.title` | Optional. When a case study has no hero image, this YouTube URL becomes the main visual. The generator uses `youtube-nocookie.com`, a 16:9 frame, the title as the iframe title, and lazy loading. Do not store the YouTube thumbnail or a view count |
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
  "embed": {
    "url": "",
    "title": ""
  },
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

## Search

Each case study gets its own title tag and meta description, generated from the artist, type of work, and venue or city. Override them with `seoTitle` and `seoDescription` when the generated line is wrong. Titles and descriptions must be unique. The build fails if two published case studies share either one, or if a title is over 70 characters or a description is outside 50 to 160 characters.

- One H1, with section headings as H2s.
- Canonical URLs use `https://www.emphasisfilms.com`.
- Open Graph and Twitter tags use the same title and description.
- Every published case study is listed in `sitemap.xml`. Drafts are omitted. A draft page, if one is ever generated, must be `noindex`.
- JSON-LD is a breadcrumb list. Add `VideoObject` only when a video is embedded and name, description, thumbnail URL, and upload date are all known. Do not name Emphasis as organizer, director, or producer of an event unless the facts say so.
- Each case study links to the matching service page and to two or three related shows.
- Close the page with one plain contact line. No forms or pop-ups.
- Listing filters for type, year, and venue are links on `work.html`. Do not generate separate filter pages.
- A show with only a line or two of confirmed content stays on the listing. Do not give it a thin standalone page.
- Images below the fold are lazy-loaded. A hero embed uses `youtube-nocookie.com` and loads lazily.

## Vercel

The project builds with `npm run build`, which validates the JSON and regenerates the index, case studies, galleries, and sitemap. Existing URLs stay in place: `work.html`, `press.html`, and the service pages.
