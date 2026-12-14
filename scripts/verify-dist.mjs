import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else files.push(path);
  }
  return files;
}

const allFiles = await walk('dist');
const htmlFiles = allFiles.filter((file) => file.endsWith('.html'));

const decode = (value) => value
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
  .replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'")
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&');
const artworkFiles = htmlFiles.filter((file) => file.includes('\\artwork\\') || file.includes('/artwork/'));
const colorFiles = htmlFiles.filter((file) => file.includes('\\color\\') || file.includes('/color/'));
const artistFiles = htmlFiles.filter((file) => file.includes('\\artist\\') || file.includes('/artist/'));
const styleFiles = htmlFiles.filter((file) => file.includes('\\style\\') || file.includes('/style/'));
const problems = [];
const ldTypes = new Map();
const titles = new Map();
const pageTitles = new Map();
let amazonLinks = 0;
let canonicalCount = 0;
let ogImageCount = 0;
let noRelated = 0;
let iiiifChecks = 0;
let shareBars = 0;

const disclaimerParts = [
  'Independent Public Domain Digital Archive',
  'Not affiliated with or endorsed by The Art Institute of Chicago',
  "All artwork images and metadata are sourced from the museum's CC0 Open Access API"
];

for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8');
  const text = decode(html);
  const rel = file.replace(/\\/g, '/');
  if (html.includes('data-share')) shareBars++;
  for (const part of disclaimerParts) {
    if (!text.includes(part)) problems.push(`${rel}: missing disclaimer part "${part}"`);
  }
  const canonical = html.match(/<link rel=canonical href=["']?([^"'\s>]+)/);
  if (canonical) {
    canonicalCount++;
    if (!canonical[1].startsWith('https://artinstituteofchicago.online/')) problems.push(`${rel}: bad canonical ${canonical[1]}`);
  } else {
    problems.push(`${rel}: missing canonical`);
  }
  if (/property=og:image/.test(html)) ogImageCount++;
  else problems.push(`${rel}: missing og:image`);

  for (const match of html.matchAll(/<script type=(?:"application\/ld\+json"|application\/ld\+json)>([\s\S]*?)<\/script>/g)) {
    try {
      const data = JSON.parse(match[1]);
      const type = data['@type'];
      ldTypes.set(type, (ldTypes.get(type) ?? 0) + 1);
    } catch (error) {
      problems.push(`${rel}: invalid JSON-LD (${error.message})`);
    }
  }

  amazonLinks += (html.match(/tag=lizardbros-20/g) ?? []).length;
  if (html.includes('amazon.com') && !/rel="?nofollow sponsored noopener/.test(html)) {
    problems.push(`${rel}: Amazon link missing rel=nofollow sponsored noopener`);
  }

  const pageTitle = decode(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '');
  pageTitles.set(pageTitle, (pageTitles.get(pageTitle) ?? 0) + 1);

  if (artworkFiles.includes(file)) {
    const title = html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '';
    titles.set(decode(title), (titles.get(decode(title)) ?? 0) + 1);
    if (!html.includes('related-block')) noRelated++;
    for (const width of ['843,', '1686,']) {
      if (html.includes(`/full/${width}/0/default.jpg`)) iiiifChecks++;
      else problems.push(`${rel}: missing IIIF ${width}`);
    }
    if (html.includes('/full/full/')) problems.push(`${rel}: contains blocked full/full IIIF link`);
    if (/<a[^>]+href=["']?https:\/\/www\.artic\.edu\/iiif\//i.test(html)) {
      problems.push(`${rel}: external artic.edu IIIF anchor`);
    }
    if (!html.includes('data-art-download') || !html.includes('data-art-view')) {
      problems.push(`${rel}: missing in-page download/view buttons`);
    }
    if (!/application\/ld\+json/.test(html)) problems.push(`${rel}: missing JSON-LD`);
  }
}

if (colorFiles.length !== 6) problems.push(`expected 6 color pages, found ${colorFiles.length}`);
if (artworkFiles.length !== 2500) problems.push(`expected 2500 artwork pages, found ${artworkFiles.length}`);
for (const file of [...artworkFiles, ...colorFiles]) {
  const html = await readFile(file, 'utf8');
  if (!html.includes('data-share')) problems.push(`${file.replace(/\\/g, '/')}: missing share bar`);
}
const expectedShareBars = artworkFiles.length + artistFiles.length + styleFiles.length + colorFiles.length + 1;
if (shareBars !== expectedShareBars) problems.push(`share bar on ${shareBars} pages, expected ${expectedShareBars}`);
if (canonicalCount !== htmlFiles.length) problems.push(`canonical on ${canonicalCount}/${htmlFiles.length} pages`);
if (ogImageCount !== htmlFiles.length) problems.push(`og:image on ${ogImageCount}/${htmlFiles.length} pages`);

const duplicateTitles = [...titles.entries()].filter(([, count]) => count > 1);
if (duplicateTitles.length) problems.push(`${duplicateTitles.length} duplicate artwork <title> values (e.g. ${duplicateTitles[0][0].slice(0, 80)})`);
const duplicatePageTitles = [...pageTitles.entries()].filter(([title, count]) => count > 1 && title);
if (duplicatePageTitles.length) problems.push(`${duplicatePageTitles.length} duplicate page <title> values (e.g. ${duplicatePageTitles[0][0].slice(0, 80)})`);

const sitemap = await readFile('dist/sitemap-0.xml', 'utf8');
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
for (const url of sitemapUrls) {
  const path = new URL(url).pathname;
  const file = path.endsWith('/') ? `dist${path}index.html` : `dist${path}`;
  if (!allFiles.includes(file.replace(/\//g, '\\'))) problems.push(`sitemap URL has no file: ${url}`);
}
if (sitemapUrls.some((url) => url.includes('/404'))) problems.push('sitemap contains 404');

const home = await readFile('dist/index.html', 'utf8');
const searchData = home.match(/id=search-data[^>]*>([\s\S]*?)<\/script>/)?.[1];
let searchRows = 0;
if (searchData) {
  try {
    searchRows = JSON.parse(searchData).length;
  } catch {
    problems.push('homepage search data is not valid JSON');
  }
} else {
  problems.push('homepage search data missing');
}
if (searchRows !== 2500) problems.push(`search index has ${searchRows} rows, expected 2500`);

const robots = await readFile('dist/robots.txt', 'utf8');
if (!robots.includes('Sitemap: https://artinstituteofchicago.online/sitemap-index.xml')) problems.push('robots.txt missing sitemap');

const downloadScript = await readFile('dist/site.js', 'utf8');
if (!downloadScript.includes('fetch(')) problems.push('site.js does not use fetch()');
if (!downloadScript.includes('blob()')) problems.push('site.js does not create a Blob');
if (downloadScript.includes('window.open')) problems.push('site.js still opens an external page');
if (!downloadScript.includes('showPreview')) problems.push('site.js missing in-page preview fallback');
for (const network of ['pinterest.com/pin/create', 'x.com/intent/post', 'facebook.com/sharer', 'navigator.share', 'clipboard.writeText']) {
  if (!downloadScript.includes(network)) problems.push(`site.js missing share support: ${network}`);
}

console.log('HTML pages:      ', htmlFiles.length);
console.log('Artwork pages:   ', artworkFiles.length);
console.log('Color pages:     ', colorFiles.length);
console.log('Canonicals:      ', canonicalCount);
console.log('OG images:       ', ogImageCount);
console.log('Amazon tag links:', amazonLinks);
console.log('IIIF variants:   ', iiiifChecks);
console.log('Sitemap URLs:    ', sitemapUrls.length);
console.log('Share bars:      ', shareBars);
console.log('Search rows:     ', searchRows);
console.log('Artwork pages without related works:', noRelated);
console.log('Duplicate artwork titles:', duplicateTitles.length);
console.log('Duplicate page titles:  ', duplicatePageTitles.length);
console.log('JSON-LD types:   ', Object.fromEntries([...ldTypes.entries()].sort()));
if (problems.length) {
  console.log('\nPROBLEMS:');
  for (const problem of problems.slice(0, 30)) console.log(' -', problem);
  console.log(`(${problems.length} total)`);
  process.exitCode = 1;
} else {
  console.log('\nAll checks passed.');
}
