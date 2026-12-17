import raw from '../data/artworks.json';
import { SITE } from './site';

export interface ArtworkColor {
  h: number;
  s: number;
  l: number;
}

export interface Artwork {
  id: number;
  title: string;
  artist_title: string | null;
  artist_id: number | null;
  date_display: string | null;
  medium_display: string | null;
  dimensions: string | null;
  place_of_origin: string | null;
  department_title: string | null;
  style_title: string | null;
  classification_title: string | null;
  subject_titles: string[] | null;
  color: ArtworkColor | null;
  image_id: string;
  credit_line: string | null;
  thumbnail: { width: number; height: number; alt_text: string | null };
}

export interface Palette {
  slug: string;
  label: string;
  hex: string;
  soft: string;
  blurb: string;
  intro: string;
  mood: string;
}

export interface Group {
  slug: string;
  name: string;
  id: number | null;
  works: Artwork[];
}

export const artworks = raw as Artwork[];

export const PALETTES: Palette[] = [
  {
    slug: 'blue',
    label: 'Blue',
    hex: '#2F4A63',
    soft: '#E4EAF0',
    blurb: 'Slate, indigo and porcelain blues for calm, collected rooms.',
    intro:
      'Blue is the quietest anchor in a gallery wall. These public domain works carry slate, indigo, porcelain and midnight blues — a considered collection for bedrooms, reading corners and dining rooms that want depth without noise.',
    mood: 'Calm · Collected · Architectural'
  },
  {
    slug: 'green',
    label: 'Green',
    hex: '#4A5D4E',
    soft: '#E6ECE5',
    blurb: 'Olive, sage and forest greens for grounded, organic spaces.',
    intro:
      'Green brings the outside in. This edit gathers public domain artworks whose dominant tones sit in the olive, sage and forest range — an organic palette for entryways, studies and rooms full of plants.',
    mood: 'Grounded · Organic · Quiet'
  },
  {
    slug: 'gold-yellow',
    label: 'Gold & Yellow',
    hex: '#B08A3E',
    soft: '#F5EEDA',
    blurb: 'Antique gold, ochre and warm yellow for sunlit walls.',
    intro:
      'Gold and yellow catch the light. From gilded grounds to ochre landscapes, these public domain works bring warmth to north-facing rooms, hallways and any wall that needs a little sun.',
    mood: 'Warm · Sunlit · Generous'
  },
  {
    slug: 'red-terracotta',
    label: 'Red & Terracotta',
    hex: '#9A3412',
    soft: '#F5E5DE',
    blurb: 'Brick, rust and terracotta reds for confident interiors.',
    intro:
      'Red and terracotta are the extroverts of the archive. Brick, rust, coral and deep crimson artworks for a dining room, a powder room or a single confident wall that can hold its own.',
    mood: 'Confident · Earthy · Warm'
  },
  {
    slug: 'earth-neutral',
    label: 'Earth & Neutral',
    hex: '#8A7460',
    soft: '#EFEAE3',
    blurb: 'Taupe, umber and stone neutrals for layered, livable rooms.',
    intro:
      'Earth and neutral tones are the connective tissue of a home. These umber, taupe, sand and stone-dominant artworks layer easily with wood, linen and plaster for rooms that feel collected over time.',
    mood: 'Layered · Livable · Timeless'
  },
  {
    slug: 'monochrome',
    label: 'Monochrome',
    hex: '#3F3F3F',
    soft: '#ECECEA',
    blurb: 'Graphite, charcoal and paper whites for graphic contrast.',
    intro:
      'Monochrome is never plain. Graphite drawings, charcoal studies, black-and-white photographs and near-neutral paintings bring graphic contrast to a hallway, a study or a gallery wall built on tone rather than color.',
    mood: 'Graphic · Precise · Timeless'
  }
];

export const paletteBySlug = new Map(PALETTES.map((palette) => [palette.slug, palette]));

export function slugify(value: string): string {
  return (value || 'untitled')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90) || 'untitled';
}

export function artworkSlug(artwork: Artwork): string {
  return `${slugify(artwork.title).slice(0, 44)}-${artwork.id}`;
}

export function artworkPath(artwork: Artwork): string {
  return `/artwork/${artworkSlug(artwork)}/`;
}

export function artistSlug(name: string, id: number | null): string {
  return `${slugify(name)}-${id ?? 'na'}`;
}

export function styleSlug(name: string): string {
  return slugify(name);
}

export function iiif(imageId: string, width: number | 'full'): string {
  const size = width === 'full' ? 'full' : `${width},`;
  return `https://www.artic.edu/iiif/2/${imageId}/full/${size}/0/default.jpg`;
}

export function imageHeight(artwork: Artwork, width: number): number {
  return Math.max(1, Math.round((width * artwork.thumbnail.height) / artwork.thumbnail.width));
}

export function paletteFor(color: ArtworkColor | null): string {
  if (!color || color.s < 10) return 'monochrome';
  const { h, s, l } = color;
  if (h >= 70 && h < 180) return 'green';
  if (h >= 180 && h < 265) return 'blue';
  if (h >= 330 || h < 15) return 'red-terracotta';
  if (h >= 15 && h < 40) return s >= 32 && l >= 32 ? 'gold-yellow' : 'earth-neutral';
  if (h >= 40 && h < 70) return s >= 38 ? 'gold-yellow' : 'earth-neutral';
  if (h >= 265 && h < 330) return s >= 38 ? 'red-terracotta' : 'earth-neutral';
  return 'earth-neutral';
}

export function paletteOfArtwork(artwork: Artwork): Palette {
  return paletteBySlug.get(paletteFor(artwork.color)) ?? PALETTES[PALETTES.length - 1];
}

export function hslToRgb(color: ArtworkColor): [number, number, number] {
  const h = color.h / 360;
  const s = color.s / 100;
  const l = color.l / 100;
  if (s === 0) {
    const value = Math.round(l * 255);
    return [value, value, value];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let value = t;
    if (value < 0) value += 1;
    if (value > 1) value -= 1;
    if (value < 1 / 6) return p + (q - p) * 6 * value;
    if (value < 1 / 2) return q;
    if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255)
  ];
}

export function hslToHex(color: ArtworkColor): string {
  const [r, g, b] = hslToRgb(color);
  return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

export function tonalPalette(color: ArtworkColor): string[] {
  const variations = [-24, -12, 0, 12, 24].map((offset) => ({
    h: color.h,
    s: Math.max(0, Math.min(100, color.s)),
    l: Math.max(4, Math.min(96, color.l + offset))
  }));
  return variations.map(hslToHex);
}

export function humanColorName(color: ArtworkColor | null): string {
  if (!color) return 'Unclassified';
  const palette = paletteBySlug.get(paletteFor(color));
  return palette ? palette.label : 'Earth & Neutral';
}

// ---------------------------------------------------------------------------
// Grouped collections
// ---------------------------------------------------------------------------

function buildGroups(works: Artwork[], keyOf: (work: Artwork) => string | null, nameOf: (work: Artwork) => string, slugOf: (work: Artwork) => string): Group[] {
  const map = new Map<string, Group>();
  for (const work of works) {
    const key = keyOf(work);
    if (!key) continue;
    let group = map.get(key);
    if (!group) {
      group = { slug: slugOf(work), name: nameOf(work), id: work.artist_id ?? null, works: [] };
      map.set(key, group);
    }
    group.works.push(work);
  }
  return [...map.values()].sort((a, b) => b.works.length - a.works.length || a.name.localeCompare(b.name));
}

export const artistGroups = buildGroups(
  artworks,
  (work) => (work.artist_title ? `${work.artist_title}::${work.artist_id ?? 'na'}` : null),
  (work) => work.artist_title as string,
  (work) => artistSlug(work.artist_title as string, work.artist_id)
);

export const artistGroupsWithPages = artistGroups.filter((group) => group.works.length >= 2);
export const artistBySlug = new Map(artistGroupsWithPages.map((group) => [group.slug, group]));

export const styleGroups = buildGroups(
  artworks,
  (work) => work.style_title,
  (work) => work.style_title as string,
  (work) => styleSlug(work.style_title as string)
);
export const styleBySlug = new Map(styleGroups.map((group) => [group.slug, group]));

export const colorGroups = PALETTES.map((palette) => ({
  palette,
  works: artworks.filter((artwork) => paletteFor(artwork.color) === palette.slug)
}));
export const colorBySlug = new Map(colorGroups.map((group) => [group.palette.slug, group]));

export const topArtists = artistGroupsWithPages.slice(0, 12);
export const topStyles = styleGroups.slice(0, 12);

// ---------------------------------------------------------------------------
// Editorial selections
// ---------------------------------------------------------------------------

const HERO_NEEDLES = [
  'a sunday on la grande jatte',
  'the bedroom',
  'under the wave off kanagawa',
  'paris street; rainy day',
  'water lilies',
  "the child's bath"
];

export function heroWorks(count = 3): Artwork[] {
  const picks: Artwork[] = [];
  const used = new Set<number>();
  for (const needle of HERO_NEEDLES) {
    const match = artworks.find((artwork) => artwork.title.toLowerCase().includes(needle));
    if (match && !used.has(match.id)) {
      picks.push(match);
      used.add(match.id);
    }
    if (picks.length >= count) break;
  }
  for (const artwork of artworks) {
    if (picks.length >= count) break;
    if (!used.has(artwork.id)) {
      picks.push(artwork);
      used.add(artwork.id);
    }
  }
  return picks;
}

export function relatedByArtist(artwork: Artwork, limit = 4): Artwork[] {
  if (!artwork.artist_title) return [];
  const group = artistGroups.find(
    (entry) => entry.name === artwork.artist_title && entry.id === (artwork.artist_id ?? null)
  ) ?? artistGroups.find((entry) => entry.name === artwork.artist_title);
  return (group?.works ?? []).filter((work) => work.id !== artwork.id).slice(0, limit);
}

export function relatedByStyle(artwork: Artwork, limit = 4): Artwork[] {
  if (!artwork.style_title) return [];
  const group = styleBySlug.get(styleSlug(artwork.style_title));
  return (group?.works ?? []).filter((work) => work.id !== artwork.id).slice(0, limit);
}

// ---------------------------------------------------------------------------
// Client-side search index: [slug, title, artist, style, department, color, imageId, width, height]
// ---------------------------------------------------------------------------

export type SearchRow = [string, string, string, string, string, string, string, number, number];

export const SEARCH_INDEX: SearchRow[] = artworks.map((artwork) => [
  artworkSlug(artwork),
  artwork.title,
  artwork.artist_title ?? '',
  artwork.style_title ?? '',
  artwork.department_title ?? '',
  paletteFor(artwork.color),
  artwork.image_id,
  artwork.thumbnail.width,
  artwork.thumbnail.height
]);

// ---------------------------------------------------------------------------
// SEO helpers
// ---------------------------------------------------------------------------

export function absoluteUrl(path: string): string {
  return new URL(path, SITE.url).href;
}

export function artworkSeoTitle(artwork: Artwork): string {
  const artist = artwork.artist_title ?? 'Unknown Artist';
  const date = artwork.date_display ? ` (${artwork.date_display})` : '';
  return `${artwork.title} by ${artist}${date} — Public Domain / Open Access High-Res Download`;
}

export function artworkDescription(artwork: Artwork): string {
  const label = 'Public Domain / Open Access (CC0) high-resolution image from the Art Institute of Chicago.';
  const max = 158;
  const budget = max - label.length - 1;
  const artist = artwork.artist_title ? ` by ${artwork.artist_title}` : '';
  const date = artwork.date_display ? `, ${artwork.date_display}` : '';

  // Keep the title, artist and license label visible; trim the title first and add the date only if it fits.
  let context = artwork.title;
  if (artist) {
    const roomForTitle = budget - artist.length - 1;
    context = roomForTitle >= 12 ? truncate(context, roomForTitle) : truncate(context, Math.floor(budget / 2));
    context += artist.length <= budget - context.length ? artist : truncate(artist, Math.max(6, budget - context.length));
  }
  if (date && context.length + date.length <= budget) context += date;

  const needsPeriod = !/[.!?…]$/.test(context);
  context = truncate(context, needsPeriod ? budget - 1 : budget);
  return `${needsPeriod ? `${context}.` : context} ${label}`;
}

export function jsonLd(schema: unknown): string {
  return JSON.stringify(schema).replace(/</g, '\\u003c');
}

export function breadcrumbSchema(items: { label: string; href: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.label,
      item: item.href ? absoluteUrl(item.href) : undefined
    }))
  };
}

export function collectionSchema(options: {
  name: string;
  description: string;
  path: string;
  works: Artwork[];
  about?: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: options.name,
    description: options.description,
    url: absoluteUrl(options.path),
    isPartOf: { '@type': 'WebSite', name: SITE.name, url: SITE.url },
    about: options.about,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: options.works.length,
      itemListElement: options.works.slice(0, 20).map((work, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: work.title,
        url: absoluteUrl(artworkPath(work))
      }))
    }
  };
}

export function artworkSchema(artwork: Artwork) {
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'VisualArtwork',
    name: artwork.title,
    url: absoluteUrl(artworkPath(artwork)),
    image: iiif(artwork.image_id, 1686),
    license: 'https://creativecommons.org/publicdomain/zero/1.0/',
    copyrightNotice: 'Public domain (CC0). Source: Art Institute of Chicago Open Access.',
    creditText: artwork.credit_line ?? 'Art Institute of Chicago Open Access',
    provider: { '@type': 'Organization', name: 'Art Institute of Chicago', url: SITE.museumUrl },
    isPartOf: { '@type': 'WebSite', name: SITE.name, url: SITE.url },
    artMedium: artwork.medium_display ?? undefined,
    dateCreated: artwork.date_display ?? undefined
  };
  if (artwork.artist_title) {
    schema.creator = { '@type': 'Person', name: artwork.artist_title };
  }
  return schema;
}

export function amazonUrl(query: string): string {
  return `https://www.amazon.com/s?k=${encodeURIComponent(query)}&tag=${SITE.amazonTag}`;
}

export function amazonDisclosure(): string {
  return SITE.amazonDisclosure;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

export function truncate(value: string, max = 160): string {
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1).trimEnd()}…`;
}
