function absoluteSocialMeta(html, origin) {
  if (!origin) return html;
  const base = new URL(origin);
  if (!['http:', 'https:'].includes(base.protocol)) throw Error('SITE_URL must be an HTTP(S) URL');
  return html.replace(/(<meta (?:property="og:(?:image|url)"|name="twitter:image") content=")([^"]+)(")/g,
    (_, before, value, after) => before + new URL(value, base.href.endsWith('/') ? base : base.href + '/').href + after);
}
module.exports = { absoluteSocialMeta };
