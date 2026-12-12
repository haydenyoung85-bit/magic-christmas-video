import { NextResponse, type NextRequest } from "next/server";

/**
 * Explicit-choice language memory. The header toggle sets cookie mcv_lang=en|es|pt-br on click.
 * Only when mcv_lang is "es" or "pt-br" do we send "/" -> "/es" | "/pt-br" and "/create" -> ".../create"
 * (query string, UTMs and fbclid preserved). Never based on Accept-Language / browser locale.
 */
export function middleware(req: NextRequest) {
  const v = req.cookies.get("mcv_lang")?.value;
  if (v !== "es" && v !== "pt-br") return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = req.nextUrl.pathname === "/create" ? `/${v}/create` : `/${v}`;
  return NextResponse.redirect(url, 307);
}

export const config = { matcher: ["/", "/create"] };
