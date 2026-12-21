import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  HOME_GEO_FAQS_2027,
  SEO_DATE_MODIFIED_ISO,
  SEO_LAST_UPDATED_LABEL,
  countWords,
  buildHomeFaqJsonLd,
  buildPlatformKnowledgeGraphJsonLd
} from './geoContent.ts';
import { generateStaticPageMetadata, generateScholarshipMetadata } from './universitySeo.ts';
import { renderRobotsTxt } from './robots.ts';

test('Every 2027 Home GEO FAQ answer is strictly 40 to 50 words for direct AI citation', () => {
  assert.ok(HOME_GEO_FAQS_2027.length >= 5 && HOME_GEO_FAQS_2027.length <= 6);
  for (const faq of HOME_GEO_FAQS_2027) {
    const words = countWords(faq.answer);
    assert.ok(
      words >= 40 && words <= 50,
      `FAQ "${faq.id}" has ${words} words (expected 40-50): ${faq.answer}`
    );
  }
});

test('Knowledge graph JSON-LD contains valid Organization, WebSite, and FAQPage schemas with dateModified', () => {
  const graph = buildPlatformKnowledgeGraphJsonLd('https://unikhoj.com');
  assert.equal(graph['@context'], 'https://schema.org');
  const nodes = graph['@graph'];
  const website = nodes.find((n: any) => n['@type'] === 'WebSite');
  const org = nodes.find(
    (n: any) => Array.isArray(n['@type']) && n['@type'].includes('Organization')
  );
  const faq = nodes.find((n: any) => n['@type'] === 'FAQPage');

  assert.ok(website, 'Expected WebSite schema');
  assert.ok(org, 'Expected Organization schema');
  assert.ok(faq, 'Expected FAQPage schema');
  assert.equal(website.dateModified, SEO_DATE_MODIFIED_ISO);
  assert.equal((faq as any).dateModified, SEO_DATE_MODIFIED_ISO);
  assert.equal((faq as any).mainEntity?.length, HOME_GEO_FAQS_2027.length);

  const standaloneFaq = buildHomeFaqJsonLd('https://unikhoj.com');
  assert.equal(standaloneFaq['@type'], 'FAQPage');
  assert.equal(standaloneFaq.dateModified, SEO_DATE_MODIFIED_ISO);
  assert.equal(SEO_LAST_UPDATED_LABEL, 'Last Updated: December 2026');
});

test('public/robots.txt, public/sitemap.xml, public/llms.txt, and index.html meet 2027 Technical SEO & GEO specs', () => {
  const rootDir = process.cwd();
  const robotsTxt = fs.readFileSync(path.join(rootDir, 'public/robots.txt'), 'utf8');
  const dynamicRobotsTxt = renderRobotsTxt('https://unikhoj.com');

  const requiredBots = [
    'Googlebot',
    'Bingbot',
    'GPTBot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'ClaudeBot',
    'anthropic-ai',
    'PerplexityBot',
    'Google-Extended',
    'Applebot-Extended',
    'CCBot',
    '*'
  ];

  for (const bot of requiredBots) {
    assert.ok(
      robotsTxt.includes(`User-agent: ${bot}`),
      `public/robots.txt missing User-agent: ${bot}`
    );
    assert.ok(
      dynamicRobotsTxt.includes(`User-agent: ${bot}`),
      `renderRobotsTxt missing User-agent: ${bot}`
    );
  }
  assert.ok(robotsTxt.includes('Disallow: /admin'));
  assert.ok(robotsTxt.includes('Disallow: /api/'));
  assert.ok(robotsTxt.includes('Sitemap: https://unikhoj.com/sitemap.xml'));

  const sitemapXml = fs.readFileSync(path.join(rootDir, 'public/sitemap.xml'), 'utf8');
  assert.ok(sitemapXml.includes('<lastmod>2026-12-12</lastmod>'));
  for (const route of ['/', '/universities', '/scholarships', '/unimatch', '/compare', '/connect', '/about']) {
    const loc = route === '/' ? 'https://unikhoj.com/' : `https://unikhoj.com${route}`;
    assert.ok(sitemapXml.includes(`<loc>${loc}</loc>`), `public/sitemap.xml missing ${loc}`);
  }

  const llmsTxt = fs.readFileSync(path.join(rootDir, 'public/llms.txt'), 'utf8');
  assert.ok(llmsTxt.includes('UniMatch'));
  assert.ok(llmsTxt.includes('Scholarships'));
  assert.ok(llmsTxt.includes('Comparison'));
  assert.ok(llmsTxt.includes('Connect'));
  assert.ok(llmsTxt.includes('December 2026'));

  const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const jsonLdMatch = indexHtml.match(
    /<script[^>]*id="unikhoj-root-jsonld"[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/
  );
  assert.ok(jsonLdMatch, 'index.html missing root JSON-LD script');
  const parsed = JSON.parse(jsonLdMatch[1]);
  assert.ok(parsed['@graph'].some((n: any) => n['@type'] === 'WebSite'));
  assert.ok(
    parsed['@graph'].some((n: any) => Array.isArray(n['@type']) && n['@type'].includes('Organization'))
  );
  assert.ok(parsed['@graph'].some((n: any) => n['@type'] === 'FAQPage'));
});

test('Static and scholarship route metadata include future-proof 2027 keywords', () => {
  const home = generateStaticPageMetadata('home');
  const unis = generateStaticPageMetadata('universities');
  const unimatch = generateStaticPageMetadata('unimatch');
  const scholarships = generateScholarshipMetadata(null);

  assert.ok(home.title.includes('UniKhoj'));
  assert.ok(home.title.includes('Discover, Compare & Apply'));
  assert.ok(unis.title.includes('2027'));
  assert.ok(unimatch.title.includes('2027'));
  assert.ok(scholarships.title.includes('2027'));
});
