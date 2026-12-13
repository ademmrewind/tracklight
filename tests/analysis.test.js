import { describe, expect, test } from "vitest";
import { analyzeCookies, analyzeRequests, checkHeaders, privacyGrade, securityGrade } from "../src/analysis.js";
import { registrableDomain, sameSite } from "../src/domains.js";
import { lookupTracker } from "../src/trackers.js";

const status = (checks) => Object.fromEntries(checks.map((c) => [c.id, c.status]));

describe("registrable domains", () => {
  test.each([
    ["www.example.com", "example.com"],
    ["a.b.example.co.uk", "example.co.uk"],
    ["shop.trendyol.com.tr", "trendyol.com.tr"],
    ["ademmrewind.github.io", "ademmrewind.github.io"],
    ["x.y.ademmrewind.github.io", "ademmrewind.github.io"],
    ["192.168.1.10", "192.168.1.10"],
    ["localhost", "localhost"],
  ])("%s -> %s", (host, site) => expect(registrableDomain(host)).toBe(site));

  test("sameSite", () => {
    expect(sameSite("cdn.example.com", "www.example.com")).toBe(true);
    expect(sameSite("alice.github.io", "bob.github.io")).toBe(false);
  });
});

test("tracker lookup matches parent domains only", () => {
  expect(lookupTracker("www.google-analytics.com")).toMatchObject({ category: "analytics", owner: "Google" });
  expect(lookupTracker("securepubads.g.doubleclick.net")?.category).toBe("advertising");
  expect(lookupTracker("notdoubleclick.net")).toBeNull();
  expect(lookupTracker("example.com")).toBeNull();
});

describe("security headers", () => {
  const strong = {
    "strict-transport-security": "max-age=63072000; includeSubDomains; preload",
    "content-security-policy": "default-src 'self'; script-src 'self' 'nonce-abc'; frame-ancestors 'none'",
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    "permissions-policy": "camera=(), microphone=()",
    server: "nginx",
  };

  test("a well-configured site gets an A", () => {
    const checks = checkHeaders(strong, "https://example.com/");
    expect(Object.values(status(checks)).every((s) => s === "pass")).toBe(true);
    expect(securityGrade(checks)).toEqual({ grade: "A", score: 100 });
  });

  test("a bare site fails", () => {
    const checks = checkHeaders({}, "https://example.com/");
    expect(status(checks)).toMatchObject({ https: "pass", hsts: "fail", csp: "fail", framing: "fail", nosniff: "fail", referrer: "warn" });
    expect(["D", "F"]).toContain(securityGrade(checks).grade);
  });

  test("plain HTTP is always F", () => {
    expect(securityGrade(checkHeaders(strong, "http://example.com/")).grade).toBe("F");
  });

  test("weak CSP, short HSTS, leaky referrer, version banner", () => {
    const s = status(
      checkHeaders(
        {
          "strict-transport-security": "max-age=3600",
          "content-security-policy": "script-src 'self' 'unsafe-inline'",
          "x-frame-options": "SAMEORIGIN",
          "referrer-policy": "unsafe-url",
          "x-powered-by": "PHP/8.1.2",
        },
        "https://example.com/",
      ),
    );
    expect(s).toMatchObject({ hsts: "warn", csp: "warn", framing: "pass", referrer: "fail", banner: "warn" });
  });

  test("unsafe-inline with nonces is fine; report-only is not enforcement", () => {
    expect(status(checkHeaders({ "content-security-policy": "script-src 'self' 'unsafe-inline' 'nonce-x'" }, "https://a.b/")).csp).toBe("pass");
    const c = checkHeaders({ "content-security-policy-report-only": "default-src 'self'" }, "https://a.b/").find((x) => x.id === "csp");
    expect(c.status).toBe("fail");
    expect(c.detail).toContain("report-only");
  });
});

test("requests are grouped by site with trackers first", () => {
  const r = analyzeRequests("shop.example.com", [
    { url: "https://shop.example.com/a.js", type: "script" },
    { url: "https://img.example.com/b.png", type: "image" },
    { url: "https://www.google-analytics.com/g/collect", type: "xmlhttprequest" },
    { url: "https://www.google-analytics.com/g/collect", type: "xmlhttprequest" },
    { url: "https://fonts.gstatic.com/f.woff2", type: "font" },
    { url: "https://connect.facebook.net/en_US/fbevents.js", type: "script" },
    { url: "not a url", type: "other" },
  ]);
  expect(r.firstParty).toBe(2);
  expect(r.thirdParties.map((p) => p.domain)).toEqual(["google-analytics.com", "facebook.net", "gstatic.com"]);
  expect(r.trackers.map((t) => t.tracker.owner)).toEqual(["Google", "Meta"]);
  expect(r.thirdParties[0].count).toBe(2);
});

test("privacy grade by tracker count", () => {
  expect([0, 2, 5, 10, 11].map((n) => privacyGrade(n).grade)).toEqual(["A", "B", "C", "D", "F"]);
});

test("cookie hygiene", () => {
  const year = Date.now() / 1000 + 2 * 365 * 86400;
  const result = analyzeCookies(
    [
      { name: "session_id", secure: true, httpOnly: false, sameSite: "lax", session: true },
      { name: "_ga", secure: false, httpOnly: false, sameSite: "no_restriction", expirationDate: year },
      { name: "cart", secure: true, httpOnly: true, sameSite: "lax", session: true },
    ],
    true,
  );
  expect(result.total).toBe(3);
  expect(result.longLived).toBe(1);
  expect(result.issues.map((i) => `${i.name}: ${i.problem.split(":")[0].split(" ")[0]}`)).toEqual([
    "session_id: looks",
    "_ga: missing",
    "_ga: SameSite=None",
  ]);
});
