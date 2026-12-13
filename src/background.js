// Service worker: records, per tab, the main document's response headers and
// every sub-request the page makes. It only observes: nothing is blocked or
// modified, and nothing is sent anywhere. Data lives in session storage and
// disappears when the browser closes.

import { analyzeRequests } from "./analysis.js";
import { hostOf } from "./domains.js";

const api = globalThis.browser ?? globalThis.chrome;
const MAX_REQUESTS = 3000;
const key = (tabId) => `tab:${tabId}`;

async function load(tabId) {
  const stored = await api.storage.session.get(key(tabId));
  return stored[key(tabId)] ?? null;
}

async function store(tabId, data) {
  await api.storage.session.set({ [key(tabId)]: data });
}

// Writes for one tab are chained so bursts of requests never overwrite each other.
const queues = new Map();
function update(tabId, fn) {
  const next = (queues.get(tabId) ?? Promise.resolve()).then(async () => {
    const data = await load(tabId);
    const result = fn(data);
    if (result) await store(tabId, result);
    return result;
  });
  queues.set(tabId, next.catch(() => undefined));
  return next;
}

async function refreshBadge(tabId, data) {
  if (!data) return;
  const { trackers } = analyzeRequests(hostOf(data.url), data.requests);
  const count = trackers.length;
  await api.action.setBadgeText({ tabId, text: count ? String(count) : "" });
  await api.action.setBadgeBackgroundColor({ tabId, color: count > 5 ? "#dc3c3d" : count ? "#d28e05" : "#0aac23" });
}

api.webRequest.onHeadersReceived.addListener(
  (details) => {
    if (details.tabId < 0) return;
    if (details.type === "main_frame") {
      const headers = {};
      for (const { name, value } of details.responseHeaders ?? []) headers[name.toLowerCase()] = value ?? "";
      update(details.tabId, () => ({ url: details.url, headers, requests: [], started: Date.now() })).then((d) =>
        refreshBadge(details.tabId, d),
      );
      return;
    }
    update(details.tabId, (data) => {
      if (!data || data.requests.length >= MAX_REQUESTS) return null;
      data.requests.push({ url: details.url, type: details.type });
      return data;
    }).then((d) => d && refreshBadge(details.tabId, d));
  },
  { urls: ["<all_urls>"] },
  ["responseHeaders"],
);

api.tabs.onRemoved.addListener((tabId) => {
  api.storage.session.remove(key(tabId));
  queues.delete(tabId);
});
