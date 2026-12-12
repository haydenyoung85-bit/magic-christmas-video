import { NextResponse, type NextRequest } from "next/server";

/**
 * Explicit-choice language memory. The header toggle sets cookie mcv_lang=es|en on click.
 * Only when mcv_lang === "es" do we send "/" -> "/es" and "/create" -> "/es/create"
 * (query string preserved). Never based on Accept-Language / browser locale.
 */
export function middleware(req: NextRequest) {
  if (req.cookies.get("mcv_lang")?.value !== "es") return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = req.nextUrl.pathname === "/create" ? "/es/create" : "/es";
  return NextResponse.redirect(url, 307);
}

export const config = { matcher: ["/", "/create"] };
