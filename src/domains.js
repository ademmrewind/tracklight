// Registrable domain ("eTLD+1") without shipping the whole Public Suffix List.
// Covers the multi-part suffixes that matter in practice; anything else falls
// back to the last two labels.

const MULTI_PART_SUFFIXES = new Set([
  // country second-level domains
  "co.uk", "org.uk", "ac.uk", "gov.uk", "ltd.uk", "plc.uk", "me.uk",
  "com.tr", "net.tr", "org.tr", "gov.tr", "edu.tr", "k12.tr", "bel.tr", "av.tr", "gen.tr",
  "com.au", "net.au", "org.au", "edu.au", "gov.au",
  "co.jp", "ne.jp", "or.jp", "ac.jp", "go.jp",
  "com.br", "net.br", "org.br", "gov.br",
  "co.nz", "org.nz", "co.za", "co.in", "net.in", "org.in", "co.kr", "or.kr",
  "com.cn", "net.cn", "org.cn", "com.mx", "com.ar", "com.sg", "com.hk", "com.tw",
  "co.il", "com.ua", "com.pl", "com.ru",
  // hosting platforms where every subdomain belongs to someone else
  "github.io", "gitlab.io", "pages.dev", "netlify.app", "vercel.app", "herokuapp.com",
  "web.app", "firebaseapp.com", "azurewebsites.net", "cloudfront.net", "appspot.com",
  "blogspot.com", "s3.amazonaws.com", "workers.dev", "fly.dev", "onrender.com",
]);

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/** @param {string} host */
export function registrableDomain(host) {
  const h = host.toLowerCase().replace(/\.$/, "");
  if (!h || IPV4.test(h) || h.includes(":") || !h.includes(".")) return h;
  const labels = h.split(".");
  for (let take = Math.min(4, labels.length - 1); take >= 2; take--) {
    const suffix = labels.slice(-take).join(".");
    if (MULTI_PART_SUFFIXES.has(suffix)) return labels.slice(-(take + 1)).join(".");
  }
  return labels.slice(-2).join(".");
}

/** @param {string} a @param {string} b */
export function sameSite(a, b) {
  return registrableDomain(a) === registrableDomain(b);
}

/** @param {string} url */
export function hostOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}
