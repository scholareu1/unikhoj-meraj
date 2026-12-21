import type { University, Scholarship } from '../types/index.ts';
import {
  DEFAULT_PLATFORM_ORIGIN,
  buildUniversitySeoUrl,
  buildScholarshipSeoUrl,
  generateUniversitySlug,
  generateScholarshipSlug
} from './universitySeo.ts';

export interface SitemapEntry {
  url: string;
  lastModified: string;
  changeFrequency: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  priority: number;
}

const PUBLIC_CORE_ROUTES: Array<{
  path: string;
  changeFrequency: SitemapEntry['changeFrequency'];
  priority: number;
}> = [
  { path: '/', changeFrequency: 'daily', priority: 1.0 },
  { path: '/universities', changeFrequency: 'daily', priority: 0.95 },
  { path: '/scholarships', changeFrequency: 'daily', priority: 0.92 },
  { path: '/compare', changeFrequency: 'weekly', priority: 0.88 },
  { path: '/unimatch', changeFrequency: 'weekly', priority: 0.88 },
  { path: '/connect', changeFrequency: 'weekly', priority: 0.85 },
  { path: '/admission', changeFrequency: 'weekly', priority: 0.85 },
  { path: '/about', changeFrequency: 'monthly', priority: 0.65 },
  { path: '/llms.txt', changeFrequency: 'weekly', priority: 0.8 }
];

/**
 * Generates Next.js `MetadataRoute.Sitemap` compatible entries for all core routes,
 * every active university in Supabase (`/university/[slug]`), and every active scholarship
 * (`/scholarship/[slug]`) with accurate `lastModified` timestamps.
 */
export function generateSitemapEntries(
  universities: Array<Pick<University, 'id' | 'name' | 'shortName' | 'slug' | 'isFeatured' | 'updatedAt' | 'verifiedDate'>>,
  baseOrigin: string = DEFAULT_PLATFORM_ORIGIN,
  scholarships: Array<Pick<Scholarship, 'id' | 'title' | 'verifiedDate'>> = []
): SitemapEntry[] {
  const cleanOrigin = (baseOrigin || DEFAULT_PLATFORM_ORIGIN).replace(/\/$/, '');
  const nowIso = new Date().toISOString();

  const staticEntries: SitemapEntry[] = PUBLIC_CORE_ROUTES.map((route) => ({
    url: `${cleanOrigin}${route.path === '/' ? '' : route.path}`,
    lastModified: nowIso,
    changeFrequency: route.changeFrequency,
    priority: route.priority
  }));

  const seenUniSlugs = new Set<string>();
  const universityEntries: SitemapEntry[] = [];

  for (const uni of universities) {
    if (!uni || !uni.name) continue;
    const slug = generateUniversitySlug(uni);
    if (!slug || seenUniSlugs.has(slug)) continue;
    seenUniSlugs.add(slug);

    const rawDate = uni.updatedAt || uni.verifiedDate;
    let lastModified = nowIso;
    if (rawDate) {
      const parsed = new Date(rawDate);
      if (!Number.isNaN(parsed.getTime())) {
        lastModified = parsed.toISOString();
      }
    }

    universityEntries.push({
      url: buildUniversitySeoUrl(uni, cleanOrigin),
      lastModified,
      changeFrequency: 'weekly',
      priority: uni.isFeatured ? 0.92 : 0.85
    });
  }

  const seenScholarshipSlugs = new Set<string>();
  const scholarshipEntries: SitemapEntry[] = [];

  for (const sch of scholarships) {
    if (!sch || !sch.title) continue;
    const slug = generateScholarshipSlug(sch);
    if (!slug || seenScholarshipSlugs.has(slug)) continue;
    seenScholarshipSlugs.add(slug);

    let lastModified = nowIso;
    if (sch.verifiedDate) {
      const parsed = new Date(sch.verifiedDate);
      if (!Number.isNaN(parsed.getTime())) {
        lastModified = parsed.toISOString();
      }
    }

    scholarshipEntries.push({
      url: buildScholarshipSeoUrl(sch, cleanOrigin),
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.86
    });
  }

  return [...staticEntries, ...universityEntries, ...scholarshipEntries];
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Serializes `SitemapEntry[]` into a valid XML Sitemap document (`/sitemap.xml`).
 */
export function renderSitemapXml(entries: SitemapEntry[]): string {
  const urlNodes = entries
    .map(
      (entry) => `  <url>
    <loc>${escapeXml(entry.url)}</loc>
    <lastmod>${escapeXml(entry.lastModified)}</lastmod>
    <changefreq>${entry.changeFrequency}</changefreq>
    <priority>${entry.priority.toFixed(2)}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlNodes}
</urlset>`;
}

export default generateSitemapEntries;
