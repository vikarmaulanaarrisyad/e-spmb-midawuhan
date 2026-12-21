import { headers } from "next/headers";

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const globalForRateLimit = globalThis as unknown as {
  spmbRateLimitStore: Map<string, RateLimitBucket> | undefined;
};

const STORE: Map<string, RateLimitBucket> =
  globalForRateLimit.spmbRateLimitStore ?? new Map<string, RateLimitBucket>();

if (!globalForRateLimit.spmbRateLimitStore) {
  globalForRateLimit.spmbRateLimitStore = STORE;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Mengambil IP klien terbaik dari header HTTP request Next.js.
 */
export async function getRequestClientIp(): Promise<string> {
  try {
    const hdrs = await headers();
    const forwarded = hdrs.get("x-forwarded-for");
    if (forwarded) {
      const first = forwarded.split(",")[0]?.trim();
      if (first) {
        return first;
      }
    }
    const realIp = hdrs.get("x-real-ip")?.trim();
    if (realIp) {
      return realIp;
    }
  } catch {
    // Abaikan jika dipanggil di luar konteks request HTTP
  }
  return "unknown-ip";
}

/**
 * Pembatas laju permintaan (sliding/fixed window ringan) di memori proses
 * untuk melindungi endpoint publik (login, daftar, cek-status, revisi berkas).
 */
export function checkRateLimit(options: {
  key: string;
  limit: number;
  windowMs: number;
}): RateLimitResult {
  const now = Date.now();

  // Bersihkan bucket kadaluwarsa secara periodik agar memori tetap kecil
  if (STORE.size > 500) {
    for (const [bucketKey, bucket] of STORE.entries()) {
      if (bucket.resetAt <= now) {
        STORE.delete(bucketKey);
      }
    }
  }

  const existing = STORE.get(options.key);
  if (!existing || existing.resetAt <= now) {
    STORE.set(options.key, {
      count: 1,
      resetAt: now + options.windowMs,
    });
    return {
      allowed: true,
      remaining: Math.max(0, options.limit - 1),
      retryAfterSeconds: Math.ceil(options.windowMs / 1000),
    };
  }

  if (existing.count >= options.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000)
      ),
    };
  }

  existing.count += 1;
  STORE.set(options.key, existing);

  return {
    allowed: true,
    remaining: Math.max(0, options.limit - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}
