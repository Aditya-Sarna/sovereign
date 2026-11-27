// Checks on the built extension: run `npm run build` first.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import en from "../src/i18n/en.json";
import es from "../src/i18n/es.json";
import fr from "../src/i18n/fr.json";
import zh from "../src/i18n/zh.json";

const dist = join(__dirname, "..", "dist");
const built = existsSync(join(dist, "chrome", "manifest.json"));

describe.skipIf(!built)("built extension", () => {
  for (const target of ["chrome", "firefox"]) {
    it(`${target}: minimal permissions, no broad host access, strict CSP`, () => {
      const m = JSON.parse(readFileSync(join(dist, target, "manifest.json"), "utf8"));
      expect(m.manifest_version).toBe(3);
      expect(m.permissions).toEqual(["alarms"]);
      expect(m.host_permissions).toBeUndefined();
      expect(JSON.stringify(m)).not.toContain("<all_urls>");
      expect(m.content_security_policy.extension_pages).toContain("connect-src 'self'");
    });
    it(`${target}: bundles contain no remote endpoints`, () => {
      for (const f of ["background.js", "content.js", "dashboard.js", "popup.js", "onboarding.js"]) {
        const code = readFileSync(join(dist, target, f), "utf8");
        const urls = (code.match(/https?:\/\/[^"'`\s)]+/g) ?? []).filter((u) => !u.startsWith("http://www.w3.org/"));
        expect(urls, f).toEqual([]);
        expect(code, f).not.toMatch(/XMLHttpRequest|WebSocket|sendBeacon|EventSource/);
      }
    });
  }
});

describe("translations", () => {
  it("every locale has every key and keeps placeholders", () => {
    for (const loc of [es, fr, zh] as Record<string, string>[]) {
      expect(Object.keys(loc).sort()).toEqual(Object.keys(en).sort());
      for (const [k, v] of Object.entries(en as Record<string, string>)) {
        if (v.includes("$1")) expect(loc[k], k).toContain("$1");
      }
    }
  });
});
