// Pure analysis functions: no browser APIs here, so everything is unit-tested.

import { registrableDomain } from "./domains.js";
import { lookupTracker } from "./trackers.js";

/** @typedef {"pass" | "warn" | "fail"} Status */
/** @typedef {{id: string, label: string, status: Status, detail: string, advice?: string, weight: number}} Check */

const ONE_HUNDRED_EIGHTY_DAYS = 15552000;

/** Parse "a b; c d" style directive lists (CSP, Permissions-Policy). */
function directives(value) {
  const map = new Map();
  for (const part of value.split(";")) {
    const [name, ...rest] = part.trim().split(/\s+/);
    if (name) map.set(name.toLowerCase(), rest.join(" "));
  }
  return map;
}

/**
 * Security headers of the main document.
 * @param {Record<string, string>} headers lower-case header names
 * @param {string} url
 * @returns {Check[]}
 */
export function checkHeaders(headers, url) {
  const h = (name) => headers[name] ?? null;
  const https = url.startsWith("https://");
  /** @type {Check[]} */
  const checks = [];
  const add = (c) => checks.push(c);

  add(
    https
      ? { id: "https", label: "HTTPS", status: "pass", detail: "The page was loaded over an encrypted connection.", weight: 3 }
      : { id: "https", label: "HTTPS", status: "fail", detail: "The page was loaded over plain HTTP.", advice: "Serve the site over HTTPS and redirect HTTP to it.", weight: 3 },
  );

  const hsts = h("strict-transport-security");
  if (!https) {
    add({ id: "hsts", label: "Strict-Transport-Security", status: "fail", detail: "Not applicable without HTTPS.", weight: 2 });
  } else if (!hsts) {
    add({ id: "hsts", label: "Strict-Transport-Security", status: "fail", detail: "Missing: the first visit can be downgraded to HTTP.", advice: "Add `Strict-Transport-Security: max-age=31536000; includeSubDomains`.", weight: 2 });
  } else {
    const maxAge = Number(/max-age=(\d+)/i.exec(hsts)?.[1] ?? 0);
    add(
      maxAge >= ONE_HUNDRED_EIGHTY_DAYS
        ? { id: "hsts", label: "Strict-Transport-Security", status: "pass", detail: `max-age ${Math.round(maxAge / 86400)} days${/includesubdomains/i.test(hsts) ? ", includes subdomains" : ""}.`, weight: 2 }
        : { id: "hsts", label: "Strict-Transport-Security", status: "warn", detail: `max-age is only ${Math.round(maxAge / 86400)} days.`, advice: "Use at least 180 days (max-age=15552000).", weight: 2 },
    );
  }

  const csp = h("content-security-policy");
  const cspReport = h("content-security-policy-report-only");
  if (!csp) {
    add({
      id: "csp",
      label: "Content-Security-Policy",
      status: "fail",
      detail: cspReport ? "Only a report-only policy is set; nothing is enforced." : "Missing: injected scripts can run freely if the site has an XSS bug.",
      advice: "Start with `default-src 'self'` and add the origins the site really needs.",
      weight: 3,
    });
  } else {
    const d = directives(csp);
    const scripts = d.get("script-src") ?? d.get("default-src") ?? "";
    const unsafe = /'unsafe-inline'/.test(scripts) && !/'nonce-|'sha(256|384|512)-|'strict-dynamic'/.test(scripts);
    const wildcard = /(^|\s)(\*|https?:|data:)(\s|$)/.test(scripts);
    if (!d.has("script-src") && !d.has("default-src")) {
      add({ id: "csp", label: "Content-Security-Policy", status: "warn", detail: "Present, but it does not restrict scripts.", advice: "Add a `script-src` or `default-src` directive.", weight: 3 });
    } else if (unsafe || wildcard) {
      add({ id: "csp", label: "Content-Security-Policy", status: "warn", detail: `Present, but scripts allow ${unsafe ? "'unsafe-inline'" : "any origin"}.`, advice: "Replace 'unsafe-inline' with nonces or hashes, and list origins explicitly.", weight: 3 });
    } else {
      add({ id: "csp", label: "Content-Security-Policy", status: "pass", detail: "Scripts are restricted to an allow-list.", weight: 3 });
    }
  }

  const frameAncestors = csp ? directives(csp).get("frame-ancestors") : undefined;
  const xfo = h("x-frame-options");
  if (frameAncestors !== undefined || /^(deny|sameorigin)$/i.test((xfo ?? "").trim())) {
    add({ id: "framing", label: "Clickjacking protection", status: "pass", detail: frameAncestors !== undefined ? `CSP frame-ancestors ${frameAncestors || "(none)"}.` : `X-Frame-Options ${xfo}.`, weight: 1 });
  } else {
    add({ id: "framing", label: "Clickjacking protection", status: "fail", detail: "Any site can embed this page in a frame.", advice: "Add `frame-ancestors 'self'` to the CSP (or X-Frame-Options: SAMEORIGIN).", weight: 1 });
  }

  add(
    (h("x-content-type-options") ?? "").toLowerCase().includes("nosniff")
      ? { id: "nosniff", label: "X-Content-Type-Options", status: "pass", detail: "nosniff: the browser will not guess content types.", weight: 1 }
      : { id: "nosniff", label: "X-Content-Type-Options", status: "fail", detail: "Missing: the browser may treat uploads or text as scripts.", advice: "Add `X-Content-Type-Options: nosniff`.", weight: 1 },
  );

  const referrer = (h("referrer-policy") ?? "").toLowerCase().split(",").pop()?.trim() ?? "";
  const strictReferrers = ["no-referrer", "same-origin", "strict-origin", "strict-origin-when-cross-origin"];
  if (!referrer) {
    add({ id: "referrer", label: "Referrer-Policy", status: "warn", detail: "Not set; modern browsers default to strict-origin-when-cross-origin.", advice: "Set it explicitly so older browsers behave the same.", weight: 1 });
  } else if (strictReferrers.includes(referrer)) {
    add({ id: "referrer", label: "Referrer-Policy", status: "pass", detail: referrer, weight: 1 });
  } else {
    add({ id: "referrer", label: "Referrer-Policy", status: referrer === "unsafe-url" ? "fail" : "warn", detail: `${referrer}: full URLs can leak to other sites.`, advice: "Use strict-origin-when-cross-origin.", weight: 1 });
  }

  add(
    h("permissions-policy")
      ? { id: "permissions", label: "Permissions-Policy", status: "pass", detail: "Restricts powerful features such as camera and geolocation.", weight: 1 }
      : { id: "permissions", label: "Permissions-Policy", status: "warn", detail: "Not set: embedded content may request camera, microphone or location.", advice: "Add e.g. `Permissions-Policy: camera=(), microphone=(), geolocation=()`.", weight: 1 },
  );

  const banner = [h("server"), h("x-powered-by")].filter((v) => v && /\d/.test(v));
  add(
    banner.length
      ? { id: "banner", label: "Version disclosure", status: "warn", detail: `Reveals software versions: ${banner.join(", ")}.`, advice: "Hide version numbers (e.g. nginx `server_tokens off`).", weight: 1 }
      : { id: "banner", label: "Version disclosure", status: "pass", detail: "No software versions in Server / X-Powered-By.", weight: 1 },
  );
  return checks;
}

/** A–F from weighted check results: pass = full weight, warn = half. */
export function securityGrade(checks) {
  const total = checks.reduce((n, c) => n + c.weight, 0);
  const got = checks.reduce((n, c) => n + (c.status === "pass" ? c.weight : c.status === "warn" ? c.weight / 2 : 0), 0);
  const ratio = total ? got / total : 0;
  const httpsFailed = checks.some((c) => c.id === "https" && c.status === "fail");
  const grade = httpsFailed ? "F" : ratio >= 0.9 ? "A" : ratio >= 0.75 ? "B" : ratio >= 0.6 ? "C" : ratio >= 0.4 ? "D" : "F";
  return { grade, score: Math.round(ratio * 100) };
}

/**
 * Group the page's sub-requests by third-party site and flag known trackers.
 * @param {string} pageHost
 * @param {{url: string, type: string}[]} requests
 */
export function analyzeRequests(pageHost, requests) {
  const site = registrableDomain(pageHost);
  /** @type {Map<string, {domain: string, hosts: Set<string>, count: number, types: Set<string>, tracker: ReturnType<typeof lookupTracker>}>} */
  const parties = new Map();
  let firstParty = 0;
  for (const r of requests) {
    let host;
    try {
      host = new URL(r.url).hostname;
    } catch {
      continue;
    }
    if (!host) continue;
    const domain = registrableDomain(host);
    if (domain === site) {
      firstParty++;
      continue;
    }
    let p = parties.get(domain);
    if (!p) {
      p = { domain, hosts: new Set(), count: 0, types: new Set(), tracker: null };
      parties.set(domain, p);
    }
    p.count++;
    p.hosts.add(host);
    p.types.add(r.type);
    p.tracker ??= lookupTracker(host);
  }
  const thirdParties = [...parties.values()]
    .map((p) => ({ ...p, hosts: [...p.hosts].sort(), types: [...p.types].sort() }))
    .sort((a, b) => Number(!!b.tracker) - Number(!!a.tracker) || b.count - a.count || a.domain.localeCompare(b.domain));
  return {
    firstParty,
    thirdParties,
    trackers: thirdParties.filter((p) => p.tracker),
  };
}

/** A–F by number of distinct tracker sites. */
export function privacyGrade(trackerCount) {
  const grade = trackerCount === 0 ? "A" : trackerCount <= 2 ? "B" : trackerCount <= 5 ? "C" : trackerCount <= 10 ? "D" : "F";
  return { grade, trackers: trackerCount };
}

/**
 * Hygiene of cookies the site sets for itself.
 * @param {{name: string, secure: boolean, httpOnly: boolean, sameSite: string, session?: boolean, expirationDate?: number}[]} cookies
 * @param {boolean} https
 */
export function analyzeCookies(cookies, https) {
  const issues = [];
  const authLike = /sess|auth|token|login|sid|jwt/i;
  for (const c of cookies) {
    if (https && !c.secure) issues.push({ name: c.name, problem: "missing Secure: can be sent over plain HTTP" });
    if (authLike.test(c.name) && !c.httpOnly) issues.push({ name: c.name, problem: "looks like a session cookie but JavaScript can read it (no HttpOnly)" });
    if (c.sameSite === "no_restriction" && !c.secure) issues.push({ name: c.name, problem: "SameSite=None without Secure is rejected by browsers" });
  }
  const year = 365 * 86400;
  const longLived = cookies.filter((c) => !c.session && c.expirationDate && c.expirationDate - Date.now() / 1000 > year).length;
  return { total: cookies.length, longLived, issues };
}
