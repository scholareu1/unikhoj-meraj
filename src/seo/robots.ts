import { DEFAULT_PLATFORM_ORIGIN } from './universitySeo.ts';

export interface RobotsRuleEntry {
  userAgent: string | string[];
  allow: string[];
  disallow: string[];
}

export interface RobotsConfig {
  rules: RobotsRuleEntry;
  aiCrawlerRules: RobotsRuleEntry[];
  sitemap: string;
  host: string;
}

export const AI_ANSWER_ENGINE_BOTS = [
  'Googlebot',
  'Bingbot',
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'Google-Extended',
  'PerplexityBot',
  'ClaudeBot',
  'anthropic-ai',
  'Applebot-Extended',
  'CCBot',
  'Amazonbot'
] as const;

const PUBLIC_ALLOWED_PATHS = [
  '/',
  '/llms.txt',
  '/llms-full.txt',
  '/sitemap.xml',
  '/university/',
  '/universities',
  '/scholarship/',
  '/scholarships',
  '/compare',
  '/unimatch',
  '/connect',
  '/admission',
  '/about'
];

const PRIVATE_DISALLOWED_PATHS = [
  '/account',
  '/account/',
  '/dashboard',
  '/dashboard/',
  '/admin',
  '/admin/',
  '/api/'
];

/**
 * Resolves legacy ("purane") URLs to their canonical UniKhoj routes for 301 permanent redirects.
 */
export function resolveLegacyRedirectUrl(pathname: string): string | null {
  const clean = (pathname || '').trim();
  if (!clean) return null;

  const lower = clean.toLowerCase().replace(/\/+$/, '') || '/';

  const exactMap: Record<string, string> = {
    '/home': '/',
    '/index.html': '/',
    '/colleges': '/universities',
    '/college-list': '/universities',
    '/indian-universities': '/universities',
    '/scholarships-list': '/scholarships',
    '/saarc-scholarships': '/scholarships',
    '/match': '/unimatch',
    '/smart-match': '/unimatch',
    '/mentors': '/connect',
    '/cws': '/connect',
    '/student-connect': '/connect',
    '/apply': '/admission',
    '/track': '/admission',
    '/track-admission': '/admission'
  };

  if (exactMap[lower]) {
    return exactMap[lower];
  }

  if (lower.startsWith('/college/')) {
    const slug = clean.slice('/college/'.length);
    return slug ? `/university/${slug}` : '/universities';
  }

  return null;
}

/**
 * Computes the incremental follow-through stagger delays (index * 40ms) for hamburger menu items.
 */
export function getHamburgerStaggerDelays(itemCount: number, isOpen: boolean, stepMs = 40): number[] {
  const count = Math.max(0, Math.floor(itemCount));
  return Array.from({ length: count }, (_, index) => (isOpen ? index * stepMs : 0));
}

/**
 * Generates Next.js `MetadataRoute.Robots` compatible configuration explicitly welcoming
 * traditional search engines (Googlebot, Bingbot) and AI answer-engine crawlers
 * (GPTBot, Google-Extended, PerplexityBot, ClaudeBot) to all university, scholarship,
 * comparison, and `/llms.txt` routes while keeping `/account` and `/admin` private.
 */
export function robots(baseOrigin: string = DEFAULT_PLATFORM_ORIGIN): RobotsConfig {
  const cleanOrigin = (baseOrigin || DEFAULT_PLATFORM_ORIGIN).replace(/\/$/, '');
  return {
    rules: {
      userAgent: '*',
      allow: PUBLIC_ALLOWED_PATHS,
      disallow: PRIVATE_DISALLOWED_PATHS
    },
    aiCrawlerRules: AI_ANSWER_ENGINE_BOTS.map((bot) => ({
      userAgent: bot,
      allow: PUBLIC_ALLOWED_PATHS,
      disallow: PRIVATE_DISALLOWED_PATHS
    })),
    sitemap: `${cleanOrigin}/sitemap.xml`,
    host: cleanOrigin
  };
}

/**
 * Serializes the robots configuration into standard `/robots.txt` plain text
 * with explicit blocks for `*` and AI crawlers (`GPTBot`, `Google-Extended`, `PerplexityBot`, `ClaudeBot`).
 */
export function renderRobotsTxt(baseOrigin: string = DEFAULT_PLATFORM_ORIGIN): string {
  const config = robots(baseOrigin);
  const cleanOrigin = (baseOrigin || DEFAULT_PLATFORM_ORIGIN).replace(/\/$/, '');

  const formatBlock = (entry: RobotsRuleEntry): string => {
    const ua = Array.isArray(entry.userAgent) ? entry.userAgent.join(', ') : entry.userAgent;
    return [
      `User-agent: ${ua}`,
      ...entry.allow.map((p) => `Allow: ${p}`),
      ...entry.disallow.map((p) => `Disallow: ${p}`)
    ].join('\n');
  };

  const blocks = [
    '# UniKhoj SEO & GEO (Generative Engine Optimization) Crawler Policy',
    `# LLMs Context File: ${cleanOrigin}/llms.txt`,
    formatBlock(config.rules),
    '',
    '# Explicit Search & AI Answer Engine Access (Googlebot, Bingbot, ChatGPT, Gemini, Perplexity, Claude)',
    ...config.aiCrawlerRules.map((rule) => formatBlock(rule)),
    '',
    `Host: ${config.host}`,
    `Sitemap: ${config.sitemap}`
  ];

  return `${blocks.join('\n')}\n`;
}

export default robots;
