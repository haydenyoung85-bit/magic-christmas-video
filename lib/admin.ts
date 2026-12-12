import { createHash, timingSafeEqual } from "node:crypto";

/** Free test orders: only when ADMIN_TEST_SECRET is set (16+ chars) and the form value matches. */
export function isAdmin(given: FormDataEntryValue | null): boolean {
  const secret = process.env.ADMIN_TEST_SECRET;
  if (!secret || secret.length < 16 || typeof given !== "string") return false;
  const digest = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(digest(given), digest(secret));
}

/** Accepts either the easier ADMIN_PASSWORD (if set) or the full ADMIN_TEST_SECRET for /admin dashboard login. */
export function isAdminPassword(value: unknown): boolean {
  if (typeof value !== "string" || !value) return false;
  if (isAdmin(value)) return true;
  const easy = process.env.ADMIN_PASSWORD?.trim();
  if (!easy) return false;
  const a = Buffer.from(value.trim());
  const b = Buffer.from(easy);
  return a.length === b.length && timingSafeEqual(a, b);
}
