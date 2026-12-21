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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

// Email signup: adds the address to the Brevo list (free plan, Contacts API).
async function handleSubscribe(request, env) {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const origin = request.headers.get("Origin");
  if (origin && origin !== "https://" + CANONICAL_HOST) return json({ error: "Forbidden." }, 403);

  let data;
  try {
    data = await request.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }

  // Honeypot: bots fill the hidden "website" field. Pretend success.
  if (data && data.website) return json({ ok: true }, 200);

  const email = String((data && data.email) || "").trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return json({ error: "Please enter a valid email address." }, 400);
  }

  if (!env.BREVO_API_KEY) return json({ error: "Signup is not available right now." }, 503);

  const res = await fetch("https://api.brevo.com/v3/contacts", {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ email, listIds: [Number(env.BREVO_LIST_ID)], updateEnabled: true }),
  });

  if (res.ok) return json({ ok: true }, 200);

  const detail = await res.text();
  console.log("Brevo error", res.status, detail.slice(0, 300));
  if (res.status === 400 && detail.includes("duplicate")) return json({ ok: true }, 200);
  return json({ error: "Something went wrong. Please try again." }, 502);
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

    if (url.pathname === "/api/subscribe") return handleSubscribe(request, env);

    const response = await env.ASSETS.fetch(request);
    const out = new Response(response.body, response);

    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      out.headers.set(name, value);
    }
    const cache = response.ok ? cacheControlFor(url.pathname) : null;
    if (cache) out.headers.set("Cache-Control", cache);

    return out;
  },

  // Weekly keep-alive: Brevo expires API keys after 90 days without use,
  // so read the signup list once a week even if nobody has signed up.
  async scheduled(event, env) {
    if (!env.BREVO_API_KEY) return;
    const res = await fetch("https://api.brevo.com/v3/contacts/lists/" + Number(env.BREVO_LIST_ID), {
      headers: { "api-key": env.BREVO_API_KEY, Accept: "application/json" },
    });
    console.log("Brevo keep-alive", res.status);
  },
};
