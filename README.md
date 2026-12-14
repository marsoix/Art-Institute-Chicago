# Art Institute of Chicago .online

An independent, static, zero-backend digital archive of **2,500 public domain artworks** from the Art Institute of Chicago's Open Access collection.

**Live domain:** https://artinstituteofchicago.online
**Repository:** https://github.com/marsoix/Art-Institute-Chicago

> Independent Public Domain Digital Archive — Not affiliated with or endorsed by The Art Institute of Chicago. All artwork images and metadata are sourced from the museum's CC0 Open Access API.

## Stack

- [Astro 5](https://astro.build/) with `output: 'static'`
- [Tailwind CSS 4](https://tailwindcss.com/) via `@tailwindcss/vite`
- `@astrojs/sitemap` for `sitemap-index.xml` + `sitemap-0.xml`
- Plain client-side JavaScript for instant search and filters
- No backend, database, accounts, analytics or tracking cookies

## Quick start

```bash
npm install
npm run fetch-data   # harvest the public-domain dataset from the museum API
npm run build        # static build + HTML minification
npm run preview      # serve dist/ locally (usually http://localhost:4321)
npm run verify       # check disclaimers, canonicals, JSON-LD, links, sitemap, IIIF variants
```

`npm run fetch-data` writes `src/data/artworks.json` (compact JSON, about 1.8 MB). Image files are never downloaded or committed.

## The dataset

`scripts/fetch-artworks.mjs` queries:

```
POST https://api.artic.edu/api/v1/artworks/search
filters: { term: { is_public_domain: true } }
         { exists: { field: "image_id" } }
```

The API caps a single search at 1,000 results, so the script combines the museum's general relevance order with curated searches for major artists, movements, cultures and media. Duplicate impressions are collapsed by artist + normalized title, and the final 2,500 are ranked with editorial boosts for iconic works. Requested fields are limited to:

`id, title, artist_title, artist_id, date_display, medium_display, dimensions, place_of_origin, department_title, style_title, classification_title, subject_titles, color, image_id, credit_line, thumbnail`

`is_public_domain` is requested only to assert the filter result and is stripped before saving. Requests are paced below the API rate limit with retry/backoff on HTTP 429.

## Pages

| Route | Count | Purpose |
| --- | --- | --- |
| `/` | 1 | Hero highlights, instant search/filter explorer, artists, movements, colors |
| `/artwork/[slug]/` | 2,500 | Viewer, metadata, dominant color, high-res downloads, related works, Amazon card |
| `/artist/[slug]/` | 254 | Every artist with 2+ works in the dataset |
| `/style/[slug]/` | 159 | Movement / culture / style collections |
| `/color/[color]/` | 6 | blue, green, gold-yellow, red-terracotta, earth-neutral, monochrome |
| `/artists/`, `/styles/`, `/colors/` | 3 | Collection indexes |
| `/about/`, `/privacy/`, `/404.html` | 3 | Licensing guide, disclosures, not-found page |

Every page includes the non-affiliation disclaimer, a canonical URL, an Open Graph image, and relevant JSON-LD (`VisualArtwork`, `CollectionPage`, `BreadcrumbList`, `WebSite`, `AboutPage`, `WebPage`).

## Sharing

Artwork and color pages include share controls for **Pinterest, X, Facebook and Instagram**. Pinterest, X and Facebook links are constructed client-side from the canonical URL, page title and Open Graph image. Instagram uses the Web Share API when available; otherwise it copies the page link to the clipboard. No share action navigates to artic.edu.

## Images

All images are rendered directly from the official Art Institute of Chicago IIIF service:

- Card / thumbnail: `https://www.artic.edu/iiif/2/{image_id}/full/400,/0/default.jpg`
- Detail view: `https://www.artic.edu/iiif/2/{image_id}/full/843,/0/default.jpg`
- High-res download: `https://www.artic.edu/iiif/2/{image_id}/full/1686,/0/default.jpg`

The unbounded `full/full` variant is **not** linked: the museum's IIIF server returns HTTP 403 for it even with a valid referer. 1686 px is the largest reliable download; 843 px is offered as a preview/backup. No button is an `<a>` to artic.edu: the high-res button uses `fetch()` + `Blob` to download the 1686 px file, and on failure an in-page `<dialog>` shows the image with a “Right-click → Save image as…” hint. The 843 px button opens that same dialog.

Aspect ratios come from the API `thumbnail.width` / `thumbnail.height`, so cards and viewers reserve space and avoid layout shift.

**Local preview note:** the museum's IIIF server checks the referer and only serves images to approved origins (the production domain or artic.edu). Images may return HTTP 403 on `http://localhost:4321`; this is a hotlink-protection behavior, not a site bug. The markup, URLs and filters are correct, and images load once the site is served from `https://artinstituteofchicago.online`. IIIF URLs were verified against the live server with the production referer.

## Design

Museum-grade minimalist gallery archive:

- Warm gallery white `#FAF9F6`, matte frame cards `#FFFFFF`, obsidian text `#111827`, warm stone `#57534E`, borders `#E7E5E4`, terracotta accent `#9A3412`
- Cormorant Garamond for artwork titles and headings; Inter for metadata, filters and technical specs
- Responsive editorial layouts, lazy-loaded images below the fold, keyboard-friendly controls

## Amazon Associates

Amazon links use the affiliate tag **`lizardbros-20`** and are marked `rel="nofollow sponsored noopener"` with `target="_blank"`. As an Amazon Associate, the site earns from qualifying purchases. No artwork is sold through this archive; links point to frames, archival paper and artist monographs. Disclosure appears on the card, in the footer, on `/about/` and on `/privacy/`.

## Build output

The production build generates **2,926 static HTML pages**. `dist/` is approximately **23.5 MB** in total (well below the requested 25 MB budget; Cloudflare Pages' actual hard limit is 25 MiB per file, which no page comes close to). The largest single HTML page is under 1 MB.

To deploy on Cloudflare Pages:

- Build command: `npm run build`
- Output directory: `dist`

## License

Artwork images and metadata: CC0 1.0 Universal, courtesy of the Art Institute of Chicago Open Access program.
Site code and editorial organization: CC0 1.0 (`package.json`). No rights over the underlying artworks are claimed.
