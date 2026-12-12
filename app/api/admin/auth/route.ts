import { NextResponse } from "next/server";
import { isAdminPassword } from "@/lib/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOKIE = "mcv_admin";
const back = (req: Request, query = "") => NextResponse.redirect(new URL(`/admin${query}`, req.url), 303);

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return back(req);
  }
  if (form.get("action") === "logout") {
    const res = back(req);
    res.cookies.set(COOKIE, "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 0 });
    return res;
  }
  const password = form.get("password");
  if (!isAdminPassword(password)) return back(req, "?error=1");
  const res = back(req);
  res.cookies.set(COOKIE, password as string, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
