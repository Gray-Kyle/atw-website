/**
 * Pages Advanced Mode (_worker.js copied to dist on build).
 *
 * Marketing APIs on apex use same-origin /api/* proxied to product hosts:
 * - /api/auth/* → auth.atw.net
 * - /api/contact, /api/public/lead-forms/*, /api/posts/public → one.atw.net (ATW One CRM)
 * - POST /api/public/intake/networks-start/start|progress|complete → one.stg.atw.net on staging hosts only (prod unrouted)
 * Other /api/* return 404.
 */
import {
  isPublicIntakePostPath,
  oneApiOriginForIntake,
  buildIntakeUpstreamHeaders,
  INTAKE_MAX_BODY_BYTES,
} from "./intake-routing.mjs";

const AUTH_API_ORIGIN = "https://auth.atw.net";
const ONE_API_ORIGIN = "https://one.atw.net";

const CORS_ALLOWED_ORIGINS = new Set([
  "https://atw-website-9br.pages.dev",
  "https://atw.net",
  "https://www.atw.net",
  "https://stg.atw.net",
  "https://www.stg.atw.net",
  "http://localhost:4321",
  "http://127.0.0.1:4321",
]);

/**
 * @param {string} pathname
 * @param {string} method
 */
function shouldProxyApi(pathname, method) {
  if (pathname.startsWith("/api/auth/")) return true;
  if (pathname === "/api/contact") return true;
  if (pathname.startsWith("/api/public/lead-forms/")) return true;
  if (pathname.startsWith("/api/posts/public")) return true;
  if (isPublicIntakePostPath(pathname)) {
    return method === "POST" || method === "OPTIONS";
  }
  return false;
}

/**
 * @param {string} pathname
 * @param {string} hostname
 */
function apiUpstreamOrigin(pathname, hostname) {
  if (isPublicIntakePostPath(pathname)) {
    return oneApiOriginForIntake(hostname);
  }
  if (pathname.startsWith("/api/auth/")) return AUTH_API_ORIGIN;
  if (pathname.startsWith("/api/posts/public")) return ONE_API_ORIGIN;
  if (pathname === "/api/contact") return ONE_API_ORIGIN;
  if (pathname.startsWith("/api/public/lead-forms/")) return ONE_API_ORIGIN;
  return AUTH_API_ORIGIN;
}

const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
  "host",
  "cf-connecting-ip",
  "cf-ipcountry",
  "cf-ray",
  "cf-visitor",
  "cdn-loop",
]);

function corsHeaders(request) {
  const origin = (request.headers.get("Origin") || "").trim();
  if (!origin || !CORS_ALLOWED_ORIGINS.has(origin)) {
    return {};
  }
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers":
      request.headers.get("Access-Control-Request-Headers") ||
      "Content-Type, Authorization, X-Requested-With, X-Atw-User-Email",
    Vary: "Origin",
  };
}

function proxyHeaders(request) {
  const headers = new Headers();
  for (const [key, value] of request.headers.entries()) {
    if (HOP_BY_HOP.has(key.toLowerCase())) continue;
    headers.append(key, value);
  }
  if (!headers.has("Accept")) headers.set("Accept", "application/json, */*");
  return headers;
}

async function proxyIntakeApi(request, env) {
  const url = new URL(request.url);
  const origin = oneApiOriginForIntake(url.hostname);
  if (!origin) {
    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }

  const contentLength = request.headers.get("Content-Length");
  if (contentLength && Number(contentLength) > INTAKE_MAX_BODY_BYTES) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: { code: "PAYLOAD_TOO_LARGE", message: "Request body too large." },
      }),
      {
        status: 413,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      },
    );
  }

  const upstream = new URL(url.pathname + url.search, origin);
  const cfIp = request.headers.get("cf-connecting-ip");
  const headers = buildIntakeUpstreamHeaders(
    request.headers,
    cfIp,
    env?.INTAKE_PROXY_SECRET,
  );
  if (!headers.has("Accept")) headers.set("Accept", "application/json, */*");

  const init = {
    method: request.method,
    headers,
    redirect: "manual",
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = request.body;
  }
  const response = await fetch(upstream.toString(), init);
  const out = new Headers(response.headers);
  out.set("Cache-Control", "no-store");
  out.set("X-Atw-Website-Proxy", "1");
  out.set("X-Atw-Website-Proxy-Origin", origin);
  for (const [key, value] of Object.entries(corsHeaders(request))) {
    out.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: out,
  });
}

async function proxyApi(request, env) {
  const url = new URL(request.url);
  if (isPublicIntakePostPath(url.pathname)) {
    return proxyIntakeApi(request, env);
  }

  const origin = apiUpstreamOrigin(url.pathname, url.hostname);
  if (!origin) {
    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }
  const upstream = new URL(url.pathname + url.search, origin);
  const init = {
    method: request.method,
    headers: proxyHeaders(request),
    redirect: "manual",
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = request.body;
  }
  const response = await fetch(upstream.toString(), init);
  const out = new Headers(response.headers);
  out.set("X-Atw-Website-Proxy", "1");
  out.set("X-Atw-Website-Proxy-Origin", origin);
  for (const [key, value] of Object.entries(corsHeaders(request))) {
    out.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: out,
  });
}

const ATW_PLATFORM_ORG_ID = "4133643";
const ONE_ORIGIN = "https://one.atw.net";

/** Legacy Amplify tenant/platform paths → One Pages. */
function legacyAppOrgRedirect(url) {
  const match = url.pathname.match(/^\/app\/org\/(\d{7})(\/.*)?$/);
  if (!match) return null;
  const orgId = match[1];
  const rest = match[2] || "/";
  if (orgId === ATW_PLATFORM_ORG_ID) {
    const target = new URL(rest === "/" ? "/" : rest, ONE_ORIGIN);
    target.search = url.search;
    return Response.redirect(target.toString(), 301);
  }
  const target = new URL("/", ONE_ORIGIN);
  target.searchParams.set("org", orgId);
  if (rest && rest !== "/") target.searchParams.set("path", rest);
  for (const [key, value] of url.searchParams.entries()) {
    if (!target.searchParams.has(key)) target.searchParams.set(key, value);
  }
  return Response.redirect(target.toString(), 302);
}

/** Guessable short paths → canonical marketing URLs (trailing slash). */
const PATH_REDIRECTS = new Map([
  ["/privacy", "/privacy-policy/"],
  ["/privacy/", "/privacy-policy/"],
  ["/directory", "/systems/directory/"],
  ["/directory/", "/systems/directory/"],
  ["/hosting", "/pricing/"],
  ["/hosting/", "/pricing/"],
  ["/credits", "/pricing/"],
  ["/credits/", "/pricing/"],
  ["/workspace", "/orbit/"],
  ["/workspace/", "/orbit/"],
  ["/worksuite", "/orbit/"],
  ["/worksuite/", "/orbit/"],
  ["/orbit", "/orbit/"],
  ["/agents", "/workforce/"],
  ["/agents/", "/workforce/"],
  ["/solutions/ai-use-cases", "/ai/"],
  ["/solutions/ai-use-cases/", "/ai/"],
]);

/**
 * Security headers (see scripts/security-headers.mjs). The CSP placeholder is
 * replaced at build time with a policy whose script hashes match the built HTML.
 * _headers only covers env.ASSETS responses, so worker-generated responses
 * (redirects, API proxy, JSON errors) get the same headers here.
 */
const CONTENT_SECURITY_POLICY = "__ATW_CSP__";

const SECURITY_HEADERS = {
  "Content-Security-Policy": CONTENT_SECURITY_POLICY,
  "X-Frame-Options": "DENY",
  "Permissions-Policy":
    "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), interest-cohort=()",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

/** @param {Response} response */
function withSecurityHeaders(response) {
  // Re-create the response: redirect responses from Response.redirect() have immutable headers.
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

const routes = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();

    const pathRedirect = PATH_REDIRECTS.get(url.pathname);
    if (pathRedirect) {
      const target = new URL(pathRedirect, url.origin);
      target.search = url.search;
      return Response.redirect(target.toString(), 301);
    }

    const orgRedirect = legacyAppOrgRedirect(url);
    if (orgRedirect) return orgRedirect;

    if (method === "OPTIONS" && url.pathname.startsWith("/api/")) {
      if (!shouldProxyApi(url.pathname, method)) {
        return new Response(null, { status: 404 });
      }
      return new Response(null, {
        status: 204,
        headers: corsHeaders(request),
      });
    }

    if (url.pathname.startsWith("/api/")) {
      if (!shouldProxyApi(url.pathname, method)) {
        return new Response(JSON.stringify({ error: "Not found" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }
      return proxyApi(request, env);
    }

    const hostedFormPath = url.pathname.match(/^\/forms\/(\d{7})\/([^/]+)\/?$/);
    if (hostedFormPath && method === "GET") {
      const accept = request.headers.get("Accept") || "";
      if (accept.includes("text/html") || accept.includes("*/*")) {
        return env.ASSETS.fetch(new URL("/forms/index.html", url.origin));
      }
    }

    return env.ASSETS.fetch(request);
  },
};

export default {
  /**
   * @param {Request} request
   * @param {{ ASSETS: { fetch: (req: Request | URL) => Promise<Response> } }} env
   */
  async fetch(request, env) {
    return withSecurityHeaders(await routes.fetch(request, env));
  },
};
