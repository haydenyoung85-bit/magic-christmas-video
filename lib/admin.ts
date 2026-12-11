import { createHash, timingSafeEqual } from "node:crypto";

/** Free test orders: only when ADMIN_TEST_SECRET is set (16+ chars) and the form value matches. */
export function isAdmin(given: FormDataEntryValue | null): boolean {
  const secret = process.env.ADMIN_TEST_SECRET;
  if (!secret || secret.length < 16 || typeof given !== "string") return false;
  const digest = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(digest(given), digest(secret));
}
