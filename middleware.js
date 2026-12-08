import { NextResponse } from "next/server";

// Fast redirect for signed-out visitors. Pages still validate the session against SQLite.
export function middleware(request) {
  if (!request.cookies.get("rc_session")) {
    const url = request.nextUrl.clone();
    url.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/boards/:path*", "/b/:path*"] };
