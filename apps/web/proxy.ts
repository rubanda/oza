import { NextResponse, type NextRequest } from "next/server"

const SESSION_COOKIES = [
  "better-auth.session_token",
  "__Secure-better-auth.session_token",
]

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const hasSession = SESSION_COOKIES.some((name) => request.cookies.get(name))

  if (
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/onboarding") ||
    pathname.startsWith("/admin")
  ) {
    if (!hasSession) {
      const loginUrl = new URL("/login", request.url)
      loginUrl.searchParams.set("from", pathname)
      return NextResponse.redirect(loginUrl)
    }
  }

  if ((pathname === "/login" || pathname === "/signup") && hasSession) {
    return NextResponse.redirect(new URL("/dashboard/new", request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/onboarding",
    "/admin",
    "/admin/:path*",
    "/login",
    "/signup",
  ],
}
