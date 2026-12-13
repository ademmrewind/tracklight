// A small, hand-curated list of well-known tracking and advertising domains,
// grouped by what they do. Matching is on the registrable domain or any
// subdomain of it. It is intentionally short and readable rather than
// exhaustive; see README for how to extend it.

/** @type {Record<string, {category: string, owner: string}>} */
export const TRACKERS = {
  // Analytics
  "google-analytics.com": { category: "analytics", owner: "Google" },
  "googletagmanager.com": { category: "analytics", owner: "Google" },
  "analytics.google.com": { category: "analytics", owner: "Google" },
  "hotjar.com": { category: "session recording", owner: "Hotjar" },
  "hotjar.io": { category: "session recording", owner: "Hotjar" },
  "clarity.ms": { category: "session recording", owner: "Microsoft" },
  "fullstory.com": { category: "session recording", owner: "FullStory" },
  "mouseflow.com": { category: "session recording", owner: "Mouseflow" },
  "smartlook.com": { category: "session recording", owner: "Smartlook" },
  "mixpanel.com": { category: "analytics", owner: "Mixpanel" },
  "segment.com": { category: "analytics", owner: "Twilio Segment" },
  "segment.io": { category: "analytics", owner: "Twilio Segment" },
  "amplitude.com": { category: "analytics", owner: "Amplitude" },
  "heap.io": { category: "analytics", owner: "Heap" },
  "heapanalytics.com": { category: "analytics", owner: "Heap" },
  "matomo.cloud": { category: "analytics", owner: "Matomo" },
  "newrelic.com": { category: "analytics", owner: "New Relic" },
  "nr-data.net": { category: "analytics", owner: "New Relic" },
  "yandex.ru": { category: "analytics", owner: "Yandex" },
  "mc.yandex.com": { category: "analytics", owner: "Yandex" },
  "quantserve.com": { category: "analytics", owner: "Quantcast" },
  "scorecardresearch.com": { category: "analytics", owner: "Comscore" },
  "chartbeat.com": { category: "analytics", owner: "Chartbeat" },
  "chartbeat.net": { category: "analytics", owner: "Chartbeat" },
  // Advertising
  "doubleclick.net": { category: "advertising", owner: "Google" },
  "googlesyndication.com": { category: "advertising", owner: "Google" },
  "googleadservices.com": { category: "advertising", owner: "Google" },
  "adservice.google.com": { category: "advertising", owner: "Google" },
  "amazon-adsystem.com": { category: "advertising", owner: "Amazon" },
  "adnxs.com": { category: "advertising", owner: "Xandr" },
  "criteo.com": { category: "advertising", owner: "Criteo" },
  "criteo.net": { category: "advertising", owner: "Criteo" },
  "taboola.com": { category: "advertising", owner: "Taboola" },
  "outbrain.com": { category: "advertising", owner: "Outbrain" },
  "rubiconproject.com": { category: "advertising", owner: "Magnite" },
  "pubmatic.com": { category: "advertising", owner: "PubMatic" },
  "openx.net": { category: "advertising", owner: "OpenX" },
  "casalemedia.com": { category: "advertising", owner: "Index Exchange" },
  "adsrvr.org": { category: "advertising", owner: "The Trade Desk" },
  "bidswitch.net": { category: "advertising", owner: "BidSwitch" },
  "moatads.com": { category: "advertising", owner: "Oracle" },
  "media.net": { category: "advertising", owner: "Media.net" },
  // Social widgets and pixels
  "facebook.net": { category: "social", owner: "Meta" },
  "connect.facebook.net": { category: "social", owner: "Meta" },
  "facebook.com": { category: "social", owner: "Meta" },
  "instagram.com": { category: "social", owner: "Meta" },
  "ads-twitter.com": { category: "social", owner: "X" },
  "analytics.twitter.com": { category: "social", owner: "X" },
  "linkedin.com": { category: "social", owner: "LinkedIn" },
  "licdn.com": { category: "social", owner: "LinkedIn" },
  "tiktok.com": { category: "social", owner: "TikTok" },
  "analytics.tiktok.com": { category: "social", owner: "TikTok" },
  "pinterest.com": { category: "social", owner: "Pinterest" },
  "snapchat.com": { category: "social", owner: "Snap" },
  "sc-static.net": { category: "social", owner: "Snap" },
  "reddit.com": { category: "social", owner: "Reddit" },
  // Fingerprinting / data brokers
  "fingerprintjs.com": { category: "fingerprinting", owner: "Fingerprint" },
  "fpjs.io": { category: "fingerprinting", owner: "Fingerprint" },
  "bluekai.com": { category: "data broker", owner: "Oracle" },
  "demdex.net": { category: "data broker", owner: "Adobe" },
  "everesttech.net": { category: "advertising", owner: "Adobe" },
  "krxd.net": { category: "data broker", owner: "Salesforce" },
  "agkn.com": { category: "data broker", owner: "Neustar" },
};

/**
 * Tracker entry for a host, matching the host itself or any parent domain.
 * @param {string} host
 */
export function lookupTracker(host) {
  const labels = host.toLowerCase().split(".");
  for (let i = 0; i < labels.length - 1; i++) {
    const candidate = labels.slice(i).join(".");
    if (TRACKERS[candidate]) return { domain: candidate, ...TRACKERS[candidate] };
  }
  return null;
}
