import { cookies } from "next/headers";
import { isAdminPassword } from "./admin";

/** True when the request carries the /admin cookie (or ?key=). */
export function isAdminRequest(req?: Request): boolean {
  const c = cookies().get("mcv_admin")?.value ?? null;
  if (c && isAdminPassword(c)) return true;
  if (req) { const k = new URL(req.url).searchParams.get("key"); if (k && isAdminPassword(k)) return true; }
  return false;
}
export const clientIp = (req: Request) => (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || undefined;
