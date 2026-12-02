import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic auth gate: if there is no Auth.js session cookie at all, send the
 * visitor to /login. Real authorisation (valid session, active user, role)
 * happens on the server in `src/lib/session.ts` for every page and action.
 */
const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];

export function proxy(request: NextRequest) {
  // API route handlers do their own auth check and answer 401 as JSON.
  if (request.nextUrl.pathname.startsWith("/api/")) return NextResponse.next();
  const hasSession = SESSION_COOKIES.some((name) => request.cookies.has(name));
  if (hasSession) return NextResponse.next();

  const url = request.nextUrl.clone();
  const callbackUrl = request.nextUrl.pathname + request.nextUrl.search;
  url.pathname = "/login";
  url.search = callbackUrl && callbackUrl !== "/" ? `?callbackUrl=${encodeURIComponent(callbackUrl)}` : "";
  return NextResponse.redirect(url);
}

export const config = {
  // Everything except auth endpoints, the login page, static assets and files.
  matcher: ["/((?!api/auth|login|_next/static|_next/image|icon.png|map-logo.png|docs/|favicon.ico).*)"],
};
