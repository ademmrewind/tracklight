// Example data so the popup can be previewed as a normal web page
// (open popup/popup.html outside the extension). Hosts are illustrative.
const third = (host, n, type = "script") => Array.from({ length: n }, (_, i) => ({ url: `https://${host}/r/${i}.js`, type }));

export const MOCK = {
  url: "https://shop.example.com/products/coffee",
  headers: {
    "strict-transport-security": "max-age=31536000; includeSubDomains",
    "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline' https://www.googletagmanager.com",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer-when-downgrade",
    server: "nginx/1.24.0",
  },
  requests: [
    ...third("shop.example.com", 24, "image"),
    ...third("cdn.example-static.com", 9, "stylesheet"),
    ...third("www.googletagmanager.com", 2),
    ...third("www.google-analytics.com", 3, "xmlhttprequest"),
    ...third("connect.facebook.net", 2),
    ...third("static.hotjar.com", 4),
    ...third("securepubads.g.doubleclick.net", 6),
    ...third("fonts.gstatic.com", 2, "font"),
  ],
  cookies: [
    { name: "session_id", secure: true, httpOnly: false, sameSite: "lax", session: true },
    { name: "_ga", secure: false, httpOnly: false, sameSite: "unspecified", expirationDate: Date.now() / 1000 + 2 * 365 * 86400 },
    { name: "cart", secure: true, httpOnly: true, sameSite: "lax", session: true },
  ],
};
