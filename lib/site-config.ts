import { revalidatePath, revalidateTag } from "next/cache";
import { getRedis, hasRedisEnv } from "./clients";
import { DEFAULT_CONFIG, mergeConfig, validateConfig, type SiteConfig } from "./site-config-shared";

export const CONFIG_KEY = "mcv:config";
export const AUDIT_KEY = "mcv:config:audit";
export const CONFIG_TAG = "mcv-config";

function rest() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url, token } : null;
}

/**
 * Live config for pages and APIs. Uses Next's data cache (15 s, tagged) so static pages stay fast;
 * saving in /admin busts the tag instantly. Never throws: falls back to defaults.
 */
export async function getSiteConfig(): Promise<SiteConfig> {
  const r = rest();
  if (!r) return DEFAULT_CONFIG;
  try {
    const res = await fetch(r.url + "/get/" + encodeURIComponent(CONFIG_KEY), {
      headers: { Authorization: "Bearer " + r.token },
      next: { revalidate: 15, tags: [CONFIG_TAG] },
    });
    if (!res.ok) return DEFAULT_CONFIG;
    const j = (await res.json()) as { result?: string | null };
    return mergeConfig(j.result ? JSON.parse(j.result) : {});
  } catch {
    return DEFAULT_CONFIG;
  }
}

/** Uncached read straight from Redis (admin editor). */
export async function getStoredConfigFresh(): Promise<{ merged: SiteConfig; raw: unknown }> {
  if (!hasRedisEnv()) return { merged: DEFAULT_CONFIG, raw: null };
  const raw = await getRedis().get<unknown>(CONFIG_KEY);
  const obj = typeof raw === "string" ? JSON.parse(raw) : raw;
  return { merged: mergeConfig(obj ?? {}), raw: obj ?? null };
}

export interface AuditEntry { at: number; action: string; summary: string; ip?: string }

function diffKeys(a: unknown, b: unknown, path = "", out: string[] = []): string[] {
  if (out.length > 40) return out;
  const isO = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v);
  if (isO(a) && isO(b)) {
    const keys = new Set([...Object.keys(a as object), ...Object.keys(b as object)]);
    for (const k of keys) diffKeys((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], path ? path + "." + k : k, out);
  } else if (JSON.stringify(a) !== JSON.stringify(b)) out.push(path || "(root)");
  return out;
}

export async function saveSiteConfig(next: unknown, action: string, ip?: string): Promise<{ ok: true; config: SiteConfig; changed: string[] } | { ok: false; errors: string[] }> {
  const merged = mergeConfig(next);
  const errors = validateConfig(merged);
  if (errors.length) return { ok: false, errors };
  const { merged: before } = await getStoredConfigFresh();
  const changed = diffKeys(before, merged);
  const redis = getRedis();
  const stored = { ...merged, updatedAt: Date.now() };
  await redis.set(CONFIG_KEY, JSON.stringify(stored));
  await logAudit({ at: Date.now(), action, summary: changed.length ? changed.slice(0, 25).join(", ") + (changed.length > 25 ? " …(+" + (changed.length - 25) + ")" : "") : "no changes", ip });
  bust();
  return { ok: true, config: merged, changed };
}

export async function resetSiteConfig(ip?: string) {
  const { merged: before } = await getStoredConfigFresh();
  await getRedis().set(CONFIG_KEY + ":backup", JSON.stringify(before));
  await getRedis().del(CONFIG_KEY);
  await logAudit({ at: Date.now(), action: "reset", summary: "Reset to defaults (previous config saved to mcv:config:backup)", ip });
  bust();
}

function bust() {
  revalidateTag(CONFIG_TAG);
  revalidatePath("/", "layout");
}

export async function logAudit(e: AuditEntry) {
  const redis = getRedis();
  await redis.lpush(AUDIT_KEY, JSON.stringify(e));
  await redis.ltrim(AUDIT_KEY, 0, 199);
}
export async function getAudit(n = 50): Promise<AuditEntry[]> {
  if (!hasRedisEnv()) return [];
  const rows = await getRedis().lrange<unknown>(AUDIT_KEY, 0, n - 1);
  return rows.map((r) => (typeof r === "string" ? JSON.parse(r) : r) as AuditEntry);
}
