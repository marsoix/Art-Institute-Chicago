#!/usr/bin/env node
/**
 * Fetch verified public domain artworks from the Art Institute of Chicago
 * Open Access API and save a compact dataset for the static site.
 *
 * Usage: npm run fetch-data
 * Optional: node scripts/fetch-artworks.mjs --limit 2500
 *
 * Only records matching BOTH filters are accepted:
 *   term:   { is_public_domain: true }
 *   exists: { field: "image_id" }
 * The is_public_domain flag is requested purely to assert the filter result,
 * then stripped before saving. Images are never downloaded.
 *
 * The API caps a single search at 1,000 results, so the harvest combines the
 * museum's own relevance order with curated queries for famous artists,
 * movements, cultures and media. Duplicates are merged and ranked.
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const OUT_FILE = resolve(ROOT, 'src/data/artworks.json');
const API = 'https://api.artic.edu/api/v1/artworks/search';
const USER_AGENT = 'ArtInstituteChicagoOnline/1.0 (https://artinstituteofchicago.online; public-domain archive)';
const PAGE_SIZE = 100;
const MAX_PAGE = 10; // API hard cap: 1,000 results per search

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index !== -1 && args[index + 1] ? Number(args[index + 1]) : fallback;
};
const LIMIT = getArg('limit', 2500);

// q: search phrase (null = the API's general relevance order)
// weight: editorial importance of this query
// pages: how many 100-record pages to request (max 10 per query)
const QUERIES = [
  { q: null, weight: 100, pages: 10 },
  { q: 'impressionism', weight: 92, pages: 4 },
  { q: 'post-impressionism', weight: 88, pages: 3 },
  { q: 'japanese', weight: 82, pages: 3 },
  { q: 'renaissance', weight: 82, pages: 3 },
  { q: 'modernism', weight: 78, pages: 3 },
  { q: 'vincent van gogh', weight: 96, pages: 3 },
  { q: 'claude monet', weight: 96, pages: 3 },
  { q: 'pierre-auguste renoir', weight: 88, pages: 2 },
  { q: 'mary cassatt', weight: 88, pages: 2 },
  { q: 'sculpture', weight: 72, pages: 3 },
  { q: 'photography', weight: 68, pages: 3 },
  { q: 'american', weight: 72, pages: 3 },
  { q: 'chicago', weight: 72, pages: 2 },
  { q: 'ancient', weight: 68, pages: 2 },
  { q: 'african', weight: 68, pages: 2 },
  { q: 'textile', weight: 62, pages: 2 },
  { q: 'landscape', weight: 68, pages: 2 },
  { q: 'portrait', weight: 68, pages: 2 },
  { q: 'still life', weight: 68, pages: 2 }
];

const FIELDS = [
  'id', 'title', 'artist_title', 'artist_id', 'date_display', 'medium_display',
  'dimensions', 'place_of_origin', 'department_title', 'style_title',
  'classification_title', 'subject_titles', 'color', 'image_id', 'credit_line',
  'thumbnail',
  // Requested only to assert the public-domain filter; removed before saving.
  'is_public_domain'
].join(',');

const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

// Global pacing: never start requests faster than ~55/minute.
let nextRequestAt = 0;
async function throttle() {
  const now = Date.now();
  const wait = Math.max(0, nextRequestAt - now);
  nextRequestAt = Math.max(now, nextRequestAt) + 1100;
  if (wait) await sleep(wait);
}

async function fetchPage(query, page) {
  const params = new URLSearchParams({ fields: FIELDS });
  if (query) params.set('q', query);
  const body = {
    query: {
      bool: {
        filter: [
          { term: { is_public_domain: true } },
          { exists: { field: 'image_id' } }
        ]
      }
    },
    limit: PAGE_SIZE,
    page
  };

  for (let attempt = 1; attempt <= 5; attempt++) {
    await throttle();
    try {
      const response = await fetch(`${API}?${params}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'AIC-User-Agent': USER_AGENT
        },
        body: JSON.stringify(body)
      });

      if (response.status === 429) {
        const wait = attempt * 12000;
        console.warn(`  rate limited on "${query ?? 'general'}" page ${page}; pausing ${wait / 1000}s`);
        await sleep(wait);
        continue;
      }
      if (response.status >= 500) {
        throw new Error(`HTTP ${response.status}`);
      }
      if (response.status === 403) {
        // The 1,000-result cap is a hard stop, not a transient failure.
        return { data: [], pagination: null, capped: true };
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${(await response.text()).slice(0, 200)}`);
      }

      const json = await response.json();
      return { data: json.data ?? [], pagination: json.pagination ?? null, capped: false };
    } catch (error) {
      if (attempt === 5) throw error;
      const wait = attempt * 2000;
      console.warn(`  "${query ?? 'general'}" page ${page} attempt ${attempt} failed (${error.message}); retrying in ${wait}ms`);
      await sleep(wait);
    }
  }
  return { data: [], pagination: null, capped: false };
}

const cleanString = (value) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  return trimmed || null;
};

function normalize(record) {
  if (record.is_public_domain !== true) return null;
  if (!record.image_id) return null;
  const width = Number(record.thumbnail?.width);
  const height = Number(record.thumbnail?.height);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;

  const subjectTitles = Array.isArray(record.subject_titles)
    ? record.subject_titles.map(cleanString).filter(Boolean).slice(0, 10)
    : [];
  const color = record.color && Number.isFinite(Number(record.color.h))
    ? {
        h: Math.round(Number(record.color.h)),
        s: Math.round(Number(record.color.s)),
        l: Math.round(Number(record.color.l))
      }
    : null;

  return {
    id: record.id,
    title: cleanString(record.title) ?? 'Untitled',
    artist_title: cleanString(record.artist_title),
    artist_id: record.artist_id ?? null,
    date_display: cleanString(record.date_display),
    medium_display: cleanString(record.medium_display),
    dimensions: cleanString(record.dimensions),
    place_of_origin: cleanString(record.place_of_origin),
    department_title: cleanString(record.department_title),
    style_title: cleanString(record.style_title),
    classification_title: cleanString(record.classification_title),
    subject_titles: subjectTitles.length ? subjectTitles : null,
    color,
    image_id: record.image_id,
    credit_line: cleanString(record.credit_line),
    thumbnail: {
      width,
      height,
      alt_text: cleanString(record.thumbnail?.alt_text)
    }
  };
}

// Editorial boosts layered on top of the API's own relevance order so the
// homepage highlights and artist pages surface the museum's best-known works.
const TITLE_BOOSTS = [
  ['the bedroom', 1200],
  ['a sunday on la grande jatte', 1200],
  ['under the wave off kanagawa', 1200],
  ['the great wave', 1200],
  ['paris street; rainy day', 600],
  ['water lilies', 600],
  ['two sisters (on the terrace)', 400],
  ["the child's bath", 400],
  ['at the moulin rouge', 400],
  ['the basket of apples', 400],
  ['the assumption of the virgin', 400],
  ['buddha shakyamuni seated in meditation', 500],
  ['stacks of wheat', 350],
  ['self-portrait', 250],
  ['the herring net', 250],
  ['lozenge composition with yellow', 300],
  ['nocturne: blue and gold', 250],
  ['the millinery shop', 250],
  ['old man with a gold chain', 250]
];

const ARTIST_BOOSTS = [
  ['vincent van gogh', 400],
  ['claude monet', 350],
  ['georges seurat', 350],
  ['gustave caillebotte', 350],
  ['katsushika hokusai', 400],
  ['pierre-auguste renoir', 250],
  ['mary cassatt', 250],
  ['henri de toulouse-lautrec', 220],
  ['paul cezanne', 220],
  ['berthe morisot', 220],
  ['piet mondrian', 220],
  ['rembrandt van rijn', 220],
  ['el greco', 220],
  ['winslow homer', 180],
  ['hilaire germain edgar degas', 180],
  ['henri matisse', 150],
  ['edvard munch', 150],
  ['vasily kandinsky', 150],
  ['john singer sargent', 150],
  ['francisco josé de goya', 150]
];

function editorialBoost(record) {
  let boost = 0;
  const title = (record.title ?? '').toLowerCase();
  const artist = (record.artist_title ?? '').toLowerCase();
  for (const [needle, points] of TITLE_BOOSTS) {
    if (title.includes(needle)) boost += points;
  }
  for (const [needle, points] of ARTIST_BOOSTS) {
    if (artist.includes(needle)) boost += points;
  }
  return boost;
}

async function main() {
  console.log('Fetching public-domain artworks from the Art Institute of Chicago API');
  console.log(`  target: ${LIMIT} works · ${QUERIES.length} curated searches · images are never downloaded\n`);

  const candidates = new Map();
  let publicDomainTotal = null;
  let requestCount = 0;

  for (const { q, weight, pages } of QUERIES) {
    const fetched = Math.min(pages, MAX_PAGE) * PAGE_SIZE;

    for (let page = 1; page <= Math.min(pages, MAX_PAGE); page++) {
      const { data, pagination, capped } = await fetchPage(q, page);
      requestCount++;
      if (pagination?.total && q === null) publicDomainTotal = pagination.total;
      if (capped || !data.length) break;

      data.forEach((record, index) => {
        const normalized = normalize(record);
        if (!normalized) return;
        const position = (page - 1) * PAGE_SIZE + index;
        // Keep a healthy score floor so works found late in a query still merge well.
        const relevance = weight * (1 - (position / fetched) * 0.6);
        const score = relevance + editorialBoost(normalized);
        const existing = candidates.get(normalized.id);
        if (!existing || score > existing.score) {
          candidates.set(normalized.id, { record: normalized, score });
        }
      });
    }

    console.log(`  ${(q ?? 'general relevance').padEnd(22)} ${q === null ? `${publicDomainTotal ?? '?'} available` : 'ranked query'} · ${candidates.size} unique works`);
  }

  const ranked = [...candidates.values()].sort((a, b) => b.score - a.score || a.record.id - b.record.id);

  // Collapse multiple impressions/variants of the same artwork (e.g. three
  // impressions of Hokusai's Great Wave) so the archive stays diverse.
  const seen = new Set();
  const selected = [];
  for (const { record } of ranked) {
    const key = `${(record.artist_title ?? '').toLowerCase()}|${(record.title ?? '')
      .normalize('NFD').replace(/\p{Diacritic}/gu, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    selected.push(record);
    if (selected.length >= LIMIT) break;
  }

  if (selected.length < LIMIT) {
    console.warn(`\n  Warning: only ${selected.length} unique works were available; wanted ${LIMIT}.`);
  }

  await mkdir(dirname(OUT_FILE), { recursive: true });
  const json = JSON.stringify(selected);
  await writeFile(OUT_FILE, json, 'utf8');

  const bytes = Buffer.byteLength(json);
  const artists = new Map();
  const styles = new Map();
  for (const work of selected) {
    if (work.artist_title) artists.set(work.artist_title, (artists.get(work.artist_title) ?? 0) + 1);
    if (work.style_title) styles.set(work.style_title, (styles.get(work.style_title) ?? 0) + 1);
  }
  const top = (map) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)
    .map(([name, count]) => `${name} (${count})`).join(', ');

  console.log(`\nSaved ${selected.length} works to src/data/artworks.json`);
  console.log(`  size: ${(bytes / 1024 / 1024).toFixed(2)} MB (compact JSON, no image files)`);
  console.log(`  candidates ranked: ${ranked.length} · API requests: ${requestCount}`);
  console.log(`  artists: ${artists.size} · styles: ${styles.size}`);
  console.log(`  top artists: ${top(artists)}`);
  console.log(`  top styles:  ${top(styles)}`);
  console.log(`  public domain + image total available: ${publicDomainTotal ?? 'unknown'}`);
}

main().catch((error) => {
  console.error('\nFetch failed:', error);
  process.exitCode = 1;
});
