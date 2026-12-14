// Single canonical host (https + non-www), security headers and cache rules.
// Everything else is served from static assets.
const CANONICAL_HOST = "santoshviswanathan.us";

const SECURITY_HEADERS = {
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), interest-cohort=()",
};

function cacheControlFor(pathname) {
  if (pathname.startsWith("/assets/fonts/")) return "public, max-age=31536000, immutable";
  if (pathname.startsWith("/assets/")) return "public, max-age=2592000";
  return null; // HTML, CSS, JS, robots, sitemap: keep default revalidation
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.hostname === "www." + CANONICAL_HOST || url.hostname === CANONICAL_HOST) {
      if (url.hostname !== CANONICAL_HOST || url.protocol !== "https:") {
        url.hostname = CANONICAL_HOST;
        url.protocol = "https:";
        return Response.redirect(url.toString(), 301);
      }
    }

    const response = await env.ASSETS.fetch(request);
    const out = new Response(response.body, response);

    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      out.headers.set(name, value);
    }
    const cache = response.ok ? cacheControlFor(url.pathname) : null;
    if (cache) out.headers.set("Cache-Control", cache);

    return out;
  },
};
