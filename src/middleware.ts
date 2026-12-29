import { NextRequest, NextResponse } from "next/server";
import { decrypt, isWebSessionToken } from "./lib/session";
import { getCorsHeaders } from "./lib/api/cors";

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Handle CORS for all API routes without applying page session redirects
  if (path.startsWith("/api/")) {
    const corsHeaders = getCorsHeaders(request);

    if (request.method === "OPTIONS") {
      return new NextResponse(null, { status: 204, headers: corsHeaders });
    }

    const response = NextResponse.next();
    for (const [key, value] of Object.entries(corsHeaders)) {
      response.headers.set(key, value);
    }
    return response;
  }

  // Define public paths (no session required)
  const isPublicPath = path === "/login";

  // Get session cookie (reject API access/refresh JWTs)
  const sessionCookie = request.cookies.get("session")?.value;
  let session = null;
  if (sessionCookie) {
    const payload = await decrypt(sessionCookie);
    if (isWebSessionToken(payload)) {
      session = payload;
    }
  }

  // Redirect logged-in users away from login page → welcome
  if (isPublicPath && session) {
    return NextResponse.redirect(new URL("/welcome", request.nextUrl));
  }

  // Redirect unauthenticated users away from protected pages → login
  if (!isPublicPath && !session) {
    return NextResponse.redirect(new URL("/login", request.nextUrl));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
