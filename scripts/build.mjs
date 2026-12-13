// Builds unpacked extensions for Chrome/Edge and Firefox into dist/.
// The only difference is the background entry: Chrome uses a service worker,
// Firefox (115+) uses an event page script.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync("manifest.json", "utf8"));
const files = ["src", "popup", "icons", "LICENSE"];

const targets = {
  chrome: manifest,
  firefox: {
    ...manifest,
    background: { scripts: ["src/background.js"], type: "module" },
    browser_specific_settings: { gecko: { id: "tracklight@ademmrewind.github.io", strict_min_version: "115.0" } },
    minimum_chrome_version: undefined,
  },
};

rmSync("dist", { recursive: true, force: true });
for (const [name, m] of Object.entries(targets)) {
  const out = `dist/${name}`;
  mkdirSync(out, { recursive: true });
  for (const f of files) cpSync(f, `${out}/${f}`, { recursive: true });
  rmSync(`${out}/popup/mock.js`, { force: true });
  writeFileSync(`${out}/popup/mock.js`, "export const MOCK = null;\n");
  writeFileSync(`${out}/manifest.json`, JSON.stringify(m, null, 2) + "\n");
  console.log(`built ${out}`);
}
