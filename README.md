# Tracklight

**See who is watching on every page.** Tracklight is a small browser extension for Chrome, Edge and Firefox. For the site you are on, it shows:

- **which third parties** the page talks to, and which of them are **trackers**;
- how well the site is protected by its **security headers**, graded A–F;
- whether its **cookies** are set safely.

It only observes. Nothing is blocked, nothing is modified, and **nothing leaves your browser**: there are no servers, no analytics and no remote lists.

[![CI](https://github.com/ademmrewind/tracklight/actions/workflows/ci.yml/badge.svg)](https://github.com/ademmrewind/tracklight/actions/workflows/ci.yml)
![Manifest V3](https://img.shields.io/badge/manifest-v3-blue)
![Dependencies](https://img.shields.io/badge/runtime_dependencies-0-brightgreen)
![License](https://img.shields.io/badge/license-MIT-green)

<p align="center"><img src="docs/popup.png" alt="Tracklight popup on an example shop page" width="380" /></p>

## What it shows

**Privacy grade (A–F)** is based on how many distinct tracker companies the page loads. Every third-party site is listed with:

- its request count;
- the kind of resources it served (script, image, font, XHR…);
- for known trackers, a label with the category and the company behind it (Google, Meta, Hotjar, Criteo…).

The toolbar badge shows the tracker count, colored by how many there are.

**Security grade (A–F)** comes from the response headers of the page itself:

| Check | Passes when |
| --- | --- |
| HTTPS | The page is served over TLS (plain HTTP is always an F) |
| Strict-Transport-Security | `max-age` is at least 180 days |
| Content-Security-Policy | Scripts are restricted: no bare `'unsafe-inline'` (nonces/hashes are fine), no `*`, `https:` or `data:` wildcards |
| Clickjacking | CSP `frame-ancestors` or `X-Frame-Options: DENY/SAMEORIGIN` |
| X-Content-Type-Options | `nosniff` |
| Referrer-Policy | One of the strict policies (`unsafe-url` fails) |
| Permissions-Policy | Present |
| Version disclosure | `Server` / `X-Powered-By` do not reveal version numbers |

Each failing check comes with a one-line fix.

**Cookie hygiene** covers the cookies the site sets for itself. Tracklight flags:

- cookies without `Secure` on HTTPS;
- session-like cookies that JavaScript can read (no `HttpOnly`);
- `SameSite=None` without `Secure`;
- cookies that live longer than a year.

## Install

**From a release (easiest)**

1. Download `tracklight-chrome.zip` or `tracklight-firefox.zip` from the [latest release](https://github.com/ademmrewind/tracklight/releases/latest) and unzip it.
2. Load it:
   - **Chrome / Edge:** open `chrome://extensions` (or `edge://extensions`), turn on *Developer mode*, click *Load unpacked* and pick the unzipped folder.
   - **Firefox (115+):** open `about:debugging#/runtime/this-firefox`, click *Load Temporary Add-on…* and pick `manifest.json`.

**From source**

```bash
git clone https://github.com/ademmrewind/tracklight.git
cd tracklight
npm install
npm test
npm run build        # dist/chrome and dist/firefox
```

Open a site, reload it once after installing, then click the Tracklight icon.

## Permissions, and why

| Permission | Used for |
| --- | --- |
| `webRequest` + `<all_urls>` | Reading response headers and seeing which hosts a page contacts (observe only, never blocking) |
| `cookies` | Reading the attributes of the current site's cookies |
| `tabs` | Knowing which tab the popup belongs to |
| `storage` | Keeping per-tab results in **session** storage, which is cleared when the browser closes |

## How it works

```
background.js (service worker)
  webRequest.onHeadersReceived
    ├─ main_frame  → reset the tab: url + response headers
    └─ sub-request → append {url, type}       ──► storage.session["tab:<id>"]
                                               └─► toolbar badge (tracker count)
popup.js
  storage.session + cookies.getAll ──► analysis.js ──► grades, lists, advice
```

- [`src/analysis.js`](src/analysis.js) is pure JavaScript with no browser APIs. The header checks, grading, request grouping and cookie checks are all unit-tested.
- Sites are grouped by *registrable domain*, so `cdn.example.com` counts as first party on `www.example.com`. [`src/domains.js`](src/domains.js) handles common multi-part suffixes (`co.uk`, `com.tr`, `github.io`…) without shipping the full Public Suffix List.
- The tracker list in [`src/trackers.js`](src/trackers.js) is short and readable on purpose. Adding an entry is one line: `"example-tracker.com": { category: "analytics", owner: "Example Inc." }`.

To preview the popup without installing, serve the folder (`npm run preview`) and open `popup/popup.html`. It renders with example data.

## Limitations

- Resources the browser serves from its memory cache do not pass through `webRequest`, so a soft reload can show fewer requests. Do a normal reload for a full picture.
- The tracker list catches the big, well-known companies, not every tracker on the web. For blocking, use a dedicated content blocker. Tracklight is for understanding what a site does.
- Header grading looks at the main document only, not at API responses or iframes.

## License

[MIT](LICENSE) © Adem
