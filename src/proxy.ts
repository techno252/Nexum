import { NextResponse, type NextRequest } from "next/server";

/** Tells server components which page was asked for, so sign-in can return people to it. */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-nexum-path", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/((?!api|art|_next|icon.svg).*)"] };
