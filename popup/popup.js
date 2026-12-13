import { analyzeCookies, analyzeRequests, checkHeaders, privacyGrade, securityGrade } from "../src/analysis.js";
import { hostOf } from "../src/domains.js";
import { MOCK } from "./mock.js";

const api = globalThis.browser ?? globalThis.chrome;
const inExtension = Boolean(api?.storage?.session);
const $ = (id) => document.getElementById(id);

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined) node.append(c);
  return node;
}

// Inline code spans in advice strings: `like this`.
function rich(text) {
  return text.split(/`([^`]+)`/).map((part, i) => (i % 2 ? el("code", { text: part }) : part));
}

const ICON = { pass: "✓", warn: "!", fail: "✕" };

async function gather() {
  if (!inExtension) return MOCK;
  const [tab] = await api.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !/^https?:/.test(tab.url ?? "")) return { unsupported: true, url: tab?.url ?? "" };
  const stored = (await api.storage.session.get(`tab:${tab.id}`))[`tab:${tab.id}`];
  if (!stored) return { notRecorded: true, url: tab.url };
  const cookies = await api.cookies.getAll({ url: stored.url }).catch(() => []);
  return { ...stored, cookies };
}

function gradeCard(label, grade, sub) {
  return el("div", { class: `grade g-${grade}` }, el("span", { class: "letter", text: grade }), el("div", {}, el("strong", { text: label }), el("span", { class: "muted", text: sub })));
}

function render(data) {
  const main = $("main");
  main.replaceChildren();
  if (data.unsupported) {
    main.append(el("p", { class: "empty", text: "Tracklight works on http:// and https:// pages." }));
    return;
  }
  if (data.notRecorded) {
    main.append(
      el("p", { class: "empty", text: "No data for this tab yet. Reload the page so Tracklight can watch it load." }),
      el("button", { class: "primary", id: "reload", text: "Reload page" }),
    );
    $("reload").onclick = async () => {
      const [tab] = await api.tabs.query({ active: true, currentWindow: true });
      await api.tabs.reload(tab.id);
      window.close();
    };
    return;
  }

  const host = hostOf(data.url);
  $("site").textContent = host;
  const checks = checkHeaders(data.headers, data.url);
  const security = securityGrade(checks);
  const requests = analyzeRequests(host, data.requests);
  const privacy = privacyGrade(requests.trackers.length);
  const cookies = analyzeCookies(data.cookies ?? [], data.url.startsWith("https://"));

  main.append(
    el(
      "section",
      { class: "grades" },
      gradeCard("Security headers", security.grade, `${security.score}/100`),
      gradeCard("Privacy", privacy.grade, `${privacy.trackers} tracker${privacy.trackers === 1 ? "" : "s"}, ${requests.thirdParties.length} third parties`),
    ),
  );

  // Trackers & third parties
  const parties = el("ul", { class: "list" });
  for (const p of requests.thirdParties.slice(0, 40)) {
    parties.append(
      el(
        "li",
        { class: p.tracker ? "tracker" : "" },
        el("span", { class: "dot", "aria-hidden": "true" }),
        el("div", { class: "grow" }, el("strong", { text: p.domain }), el("span", { class: "muted", text: p.tracker ? `${p.tracker.category} · ${p.tracker.owner}` : p.types.join(", ") })),
        el("span", { class: "count", text: `${p.count}` }),
      ),
    );
  }
  main.append(
    el(
      "details",
      { open: "" },
      el("summary", {}, el("span", { text: "Third parties" }), el("span", { class: "pill", text: `${requests.trackers.length} trackers · ${requests.firstParty} first-party requests` })),
      requests.thirdParties.length ? parties : el("p", { class: "muted pad", text: "This page loaded nothing from other sites." }),
    ),
  );

  // Header checks
  const list = el("ul", { class: "checks" });
  for (const c of checks) {
    list.append(
      el(
        "li",
        { class: `s-${c.status}` },
        el("span", { class: "icon", "aria-label": c.status, text: ICON[c.status] }),
        el("div", { class: "grow" }, el("strong", { text: c.label }), el("span", { class: "muted" }, ...rich(c.detail)), c.advice && c.status !== "pass" ? el("span", { class: "advice" }, ...rich(c.advice)) : null),
      ),
    );
  }
  const failing = checks.filter((c) => c.status !== "pass").length;
  main.append(el("details", { ...(failing ? { open: "" } : {}) }, el("summary", {}, el("span", { text: "Security headers" }), el("span", { class: "pill", text: `${checks.length - failing}/${checks.length} passed` })), list));

  // Cookies
  const cookieList = el("ul", { class: "checks" });
  for (const issue of cookies.issues.slice(0, 20)) {
    cookieList.append(el("li", { class: "s-warn" }, el("span", { class: "icon", text: "!" }), el("div", { class: "grow" }, el("strong", { text: issue.name }), el("span", { class: "muted", text: issue.problem }))));
  }
  main.append(
    el(
      "details",
      {},
      el("summary", {}, el("span", { text: "Cookies" }), el("span", { class: "pill", text: `${cookies.total} set · ${cookies.issues.length} issues · ${cookies.longLived} last over a year` })),
      cookies.issues.length ? cookieList : el("p", { class: "muted pad", text: cookies.total ? "No problems found in this site's cookies." : "This site set no cookies." }),
    ),
  );
}

$("mock-note").hidden = inExtension;
gather().then(render);
