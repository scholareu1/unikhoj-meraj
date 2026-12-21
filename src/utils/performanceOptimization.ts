import type { University } from '../types/index.ts';
import { filterUniversities, sortUniversitiesByPriority, sortUniversitiesGlobal } from './matching.ts';

export interface CacheEntry<T> {
  data: T;
  timestamp: number;
  expiresAt: number;
  etag?: string;
}

export interface FetchCacheOptions {
  /** Cache TTL in milliseconds (default: 5 minutes) */
  ttlMs?: number;
  /** Allow serving stale cached data while revalidating in background (default: true) */
  staleWhileRevalidate?: boolean;
  /** Persist response in sessionStorage if running in browser (default: false) */
  persistSession?: boolean;
  /** Request timeout in milliseconds (default: 8000ms) */
  timeoutMs?: number;
  /** Force bypass cache */
  forceRefresh?: boolean;
}

export interface UniversityPaginationParams {
  page?: number;
  limit?: number;
  search?: string;
  state?: string;
  stream?: string;
  degree?: string;
  type?: string;
  maxBudgetINR?: number;
  hasNepaliCommunity?: boolean;
  sortBy?: 'nirf-asc' | 'ranking' | 'priority' | 'fee-asc' | 'fee-desc' | 'name-asc' | 'name' | string;
}

export interface PaginatedUniversitiesResult {
  universities: University[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
  cached?: boolean;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const inflightRequests = new Map<string, Promise<unknown>>();

const SESSION_PREFIX = 'unikhoj_api_cache_v3:';

/**
 * Clears all in-memory and sessionStorage API caches (useful for testing or admin updates).
 */
export function clearApiCache(prefix?: string): void {
  if (!prefix) {
    memoryCache.clear();
    inflightRequests.clear();
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < window.sessionStorage.length; i++) {
          const k = window.sessionStorage.key(i);
          if (k && k.startsWith(SESSION_PREFIX)) keysToRemove.push(k);
        }
        keysToRemove.forEach((k) => window.sessionStorage.removeItem(k));
      } catch {
        // Ignore storage quota / security errors
      }
    }
    return;
  }

  for (const key of Array.from(memoryCache.keys())) {
    if (key.startsWith(prefix)) memoryCache.delete(key);
  }
  for (const key of Array.from(inflightRequests.keys())) {
    if (key.startsWith(prefix)) inflightRequests.delete(key);
  }
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const targetPrefix = SESSION_PREFIX + prefix;
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.sessionStorage.length; i++) {
        const k = window.sessionStorage.key(i);
        if (k && k.startsWith(targetPrefix)) keysToRemove.push(k);
      }
      keysToRemove.forEach((k) => window.sessionStorage.removeItem(k));
    } catch {
      // Ignore storage errors
    }
  }
}

export const DEFAULT_CACHE_TTL_MS = 15 * 60 * 1000; // 15-minute TTL

/**
 * Single-flight request deduplicator + multi-tier cache (in-memory + optional sessionStorage)
 * with configurable TTL expiration (default: 15 minutes), stale-while-revalidate, and request timeout.
 */
export async function fetchWithCacheAndDedup<T>(
  cacheKey: string,
  fetcher: (signal: AbortSignal) => Promise<T>,
  options: FetchCacheOptions = {}
): Promise<T> {
  const {
    ttlMs = DEFAULT_CACHE_TTL_MS,
    staleWhileRevalidate = true,
    persistSession = false,
    timeoutMs = 8000,
    forceRefresh = false,
  } = options;

  const now = Date.now();

  if (!forceRefresh) {
    const existingMem = memoryCache.get(cacheKey) as CacheEntry<T> | undefined;
    if (existingMem) {
      if (now < existingMem.expiresAt) {
        return existingMem.data;
      }
      if (staleWhileRevalidate) {
        if (!inflightRequests.has(cacheKey)) {
          void triggerFetchAndStore(cacheKey, fetcher, ttlMs, persistSession, timeoutMs).catch(() => {});
        }
        return existingMem.data;
      }
    }

    if (persistSession && typeof window !== 'undefined' && window.sessionStorage) {
      try {
        const raw = window.sessionStorage.getItem(SESSION_PREFIX + cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as CacheEntry<T>;
          if (parsed && parsed.data !== undefined) {
            memoryCache.set(cacheKey, parsed);
            if (now < parsed.expiresAt) {
              return parsed.data;
            }
            if (staleWhileRevalidate) {
              if (!inflightRequests.has(cacheKey)) {
                void triggerFetchAndStore(cacheKey, fetcher, ttlMs, persistSession, timeoutMs).catch(() => {});
              }
              return parsed.data;
            }
          }
        }
      } catch {
        // Ignore corrupt session storage
      }
    }
  }

  // Deduplicate concurrent identical requests
  const existingInflight = inflightRequests.get(cacheKey) as Promise<T> | undefined;
  if (existingInflight) {
    return existingInflight;
  }

  return triggerFetchAndStore(cacheKey, fetcher, ttlMs, persistSession, timeoutMs);
}

async function triggerFetchAndStore<T>(
  cacheKey: string,
  fetcher: (signal: AbortSignal) => Promise<T>,
  ttlMs: number,
  persistSession: boolean,
  timeoutMs: number
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const requestPromise = (async () => {
    try {
      const data = await fetcher(controller.signal);
      const now = Date.now();
      const entry: CacheEntry<T> = {
        data,
        timestamp: now,
        expiresAt: now + ttlMs,
      };
      memoryCache.set(cacheKey, entry);

      if (persistSession && typeof window !== 'undefined' && window.sessionStorage) {
        try {
          window.sessionStorage.setItem(SESSION_PREFIX + cacheKey, JSON.stringify(entry));
        } catch {
          // Ignore storage quota exceeded
        }
      }
      return data;
    } finally {
      clearTimeout(timer);
      inflightRequests.delete(cacheKey);
    }
  })();

  inflightRequests.set(cacheKey, requestPromise);
  return requestPromise;
}

/**
 * Pure server/client pagination & filtering engine for universities.
 * Ensures 10-20 items per page (default: 15) and fast deterministic filtering.
 */
export function paginateAndFilterUniversities(
  universities: University[],
  params: UniversityPaginationParams = {}
): PaginatedUniversitiesResult {
  const rawPage = Number(params.page) || 1;
  const page = Math.max(1, Math.floor(rawPage));
  const rawLimit = Number(params.limit) || 15;
  // Default page size is 15 (within the 10-20 per page specification), clamped safely to 1..50
  const limit = Math.min(50, Math.max(1, Math.floor(rawLimit)));

  const filtered = filterUniversities(universities, {
    search: params.search,
    state: params.state,
    stream: params.stream,
    degree: params.degree,
    type: params.type,
    maxBudgetINR: params.maxBudgetINR && params.maxBudgetINR < 450000 ? params.maxBudgetINR : undefined,
    hasNepaliCommunity: Boolean(params.hasNepaliCommunity),
  });

  const sortBy = params.sortBy || 'nirf-asc';
  let sorted: University[];

  if (sortBy === 'priority') {
    sorted = sortUniversitiesByPriority(filtered);
  } else if (sortBy === 'fee-low') {
    sorted = sortUniversitiesGlobal(filtered, 'fee-asc');
  } else if (sortBy === 'fee-high') {
    sorted = sortUniversitiesGlobal(filtered, 'fee-desc');
  } else {
    sorted = sortUniversitiesGlobal(filtered, sortBy);
  }

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * limit;
  const pageItems = sorted.slice(startIndex, startIndex + limit);

  return {
    universities: pageItems,
    page: safePage,
    limit,
    total,
    totalPages,
    hasMore: safePage < totalPages,
  };
}

/**
 * Optimizes image URLs to request lightweight WebP/AVIF formats and exact responsive dimensions.
 */
export function optimizeImageUrl(
  url: string | undefined | null,
  options: { width?: number; quality?: number; format?: 'webp' | 'avif' } = {}
): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('data:')) return trimmed;

  const { width = 640, quality = 75, format = 'webp' } = options;

  try {
    if (trimmed.includes('images.unsplash.com')) {
      const parsed = new URL(trimmed);
      parsed.searchParams.set('auto', 'format');
      parsed.searchParams.set('fit', 'crop');
      parsed.searchParams.set('fm', format);
      parsed.searchParams.set('q', String(quality));
      parsed.searchParams.set('w', String(width));
      return parsed.toString();
    }
  } catch {
    // Fallback to original URL if URL parsing fails
  }

  return trimmed;
}

/**
 * Maps each of the 6 primary platform modules (and auxiliary routes) to its exact
 * branded status subtitle shown inside UniKhojGlassLoader.
 */
export function getModuleStatusText(tab?: string, customText?: string): string {
  if (customText && customText.trim()) return customText.trim();
  switch (tab) {
    case 'universities':
      return 'Loading Verified Universities...';
    case 'scholarships':
      return 'Exploring Verified Scholarships...';
    case 'compare':
      return 'Comparing Institutions...';
    case 'unimatch':
      return 'Matching Your Academic Profile...';
    case 'connect':
      return 'Connecting with Nepali Seniors...';
    case 'admission':
      return 'Syncing Live Admission Status...';
    case 'dashboard':
      return 'Loading Your Student Profile...';
    case 'admin':
      return 'Opening Admin Command Center...';
    case 'home':
    default:
      return 'Loading Verified Universities...';
  }
}

export const HEAVY_TASK_LOADER_THRESHOLD_MS = 400;

/**
 * Pure predicate that determines whether the custom UniKhojGlassLoader should trigger.
 * Returns true ONLY if a real network request or heavy database fetch is still pending
 * after exceeding the 400ms threshold.
 */
export function shouldShowHeavyTaskLoader(
  elapsedMs: number,
  isTaskPending: boolean,
  thresholdMs: number = HEAVY_TASK_LOADER_THRESHOLD_MS
): boolean {
  return Boolean(isTaskPending && elapsedMs > thresholdMs);
}

/**
 * Executes an asynchronous network or database task and only invokes `onLoaderChange(true)`
 * if the task takes longer than `thresholdMs` (default: 400ms). Fast or cached tasks (<= 400ms)
 * never trigger the full loader.
 */
export async function runWithDelayedLoader<T>(
  task: () => Promise<T>,
  onLoaderChange: (visible: boolean) => void,
  thresholdMs: number = HEAVY_TASK_LOADER_THRESHOLD_MS
): Promise<T> {
  let didShow = false;
  let settled = false;
  const timer = setTimeout(() => {
    if (!settled) {
      didShow = true;
      onLoaderChange(true);
    }
  }, thresholdMs);

  try {
    return await task();
  } finally {
    settled = true;
    clearTimeout(timer);
    if (didShow) {
      onLoaderChange(false);
    }
  }
}


