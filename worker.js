// Redirects www to the non-www domain (single canonical host); everything else is served from static assets.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === "www.santoshviswanathan.us") {
      url.hostname = "santoshviswanathan.us";
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};
