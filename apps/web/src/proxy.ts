import { NextResponse, type NextRequest } from "next/server";

import { serverEnv } from "@/lib/env";

// The browser calls these with the person's own AI key. The key never reaches our server.
const AI_PROVIDERS = [
  "https://api.openai.com",
  "https://generativelanguage.googleapis.com",
  "https://openrouter.ai",
].join(" ");

function clientIp(request: NextRequest): string {
  // Set by the hosting platform. It overwrites whatever the visitor sent.
  return request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
}

/** Pass /api requests to the FastAPI service, so its cookie belongs to this site. */
function forwardToApi(request: NextRequest): NextResponse {
  const { apiUrl, proxySecret } = serverEnv();
  const headers = new Headers(request.headers);
  headers.set("x-proxy-secret", proxySecret);
  headers.set("x-client-ip", clientIp(request));
  const target = new URL(apiUrl + request.nextUrl.pathname.slice("/api".length) + request.nextUrl.search);
  return NextResponse.rewrite(target, { request: { headers } });
}

function contentSecurityPolicy(nonce: string): string {
  const isDev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // Radix and Sonner add style tags at runtime without a nonce.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src 'self' ${AI_PROVIDERS}${isDev ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function proxy(request: NextRequest): NextResponse {
  if (request.nextUrl.pathname.startsWith("/api/")) return forwardToApi(request);

  const policy = contentSecurityPolicy(Buffer.from(crypto.randomUUID()).toString("base64"));
  const headers = new Headers(request.headers);
  // Next.js reads the nonce from this header and adds it to its own scripts.
  headers.set("Content-Security-Policy", policy);
  headers.set("x-client-ip", clientIp(request));
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|photos/).*)"],
};
