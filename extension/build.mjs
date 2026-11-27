// Build: node build.mjs [--watch]  ->  dist/chrome, dist/firefox, dist/demo
import { build } from "esbuild";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const modelPath = join(root, "..", "model", "out", "model.json");
if (!existsSync(modelPath)) throw new Error("model/out/model.json missing: run `uv run python train.py` in model/");

const SITES = ["chatgpt.com", "chat.openai.com", "claude.ai", "gemini.google.com", "copilot.microsoft.com", "chat.mistral.ai", "chat.deepseek.com"];
const matches = SITES.map((h) => `https://${h}/*`);
const LOCALES = { en: "en", es: "es", fr: "fr", zh_CN: "zh" };

// --- tiny PNG writer for the icon (no image dependencies) ------------------------
function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function icon(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const c = (size - 1) / 2, r = size * 0.46, ring = size * 0.12;
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - c, y - c);
      const i = y * (size * 4 + 1) + 1 + x * 4;
      let rgba = [0, 0, 0, 0];
      if (d <= r) rgba = [47, 111, 143, 255];
      if (d <= r - ring) rgba = [255, 255, 255, 255];
      if (d <= r * 0.32) rgba = [47, 111, 143, 255];
      raw.set(rgba, i);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

function manifest(target) {
  const m = {
    manifest_version: 3,
    name: "__MSG_extName__",
    description: "__MSG_extDescription__",
    version: pkg.version,
    default_locale: "en",
    icons: { 16: "icons/16.png", 48: "icons/48.png", 128: "icons/128.png" },
    action: { default_popup: "popup.html", default_icon: { 16: "icons/16.png", 48: "icons/48.png" } },
    permissions: ["alarms"],
    content_scripts: [{ matches, js: ["content.js"], run_at: "document_idle" }],
    content_security_policy: { extension_pages: "script-src 'self'; object-src 'self'; connect-src 'self'" },
    options_page: "dashboard.html",
  };
  if (target === "chrome") m.background = { service_worker: "background.js" };
  else {
    m.background = { scripts: ["background.js"] };
    m.browser_specific_settings = { gecko: { id: "sovereign@cognitive-sovereignty.org", strict_min_version: "115.0" } };
  }
  return m;
}

const entries = { background: "src/background.ts", content: "src/content.ts", dashboard: "src/ui/dashboard.ts", onboarding: "src/ui/onboarding.ts", popup: "src/ui/popup.ts" };
rmSync(join(root, "dist"), { recursive: true, force: true });
for (const target of ["chrome", "firefox"]) {
  const out = join(root, "dist", target);
  mkdirSync(join(out, "icons"), { recursive: true });
  await build({ entryPoints: entries, outdir: out, bundle: true, format: "iife", target: ["chrome110", "firefox115"], minify: true, sourcemap: false, legalComments: "none", logLevel: "warning" });
  cpSync(join(root, "static"), out, { recursive: true });
  cpSync(modelPath, join(out, "model.json"));
  for (const s of [16, 48, 128]) writeFileSync(join(out, "icons", `${s}.png`), icon(s));
  for (const [dir, lang] of Object.entries(LOCALES)) {
    const msgs = JSON.parse(readFileSync(join(root, "src", "i18n", `${lang}.json`), "utf8"));
    mkdirSync(join(out, "_locales", dir), { recursive: true });
    writeFileSync(join(out, "_locales", dir, "messages.json"), JSON.stringify({
      extName: { message: msgs.extName }, extDescription: { message: msgs.extDescription },
    }, null, 2));
  }
  writeFileSync(join(out, "manifest.json"), JSON.stringify(manifest(target), null, 2));
}
// web demo (same classifier, no extension APIs)
const demo = join(root, "dist", "demo");
mkdirSync(demo, { recursive: true });
await build({ entryPoints: { demo: "../demo/demo.ts" }, outdir: demo, bundle: true, format: "iife", minify: true, logLevel: "warning" });
cpSync(join(root, "..", "demo", "index.html"), join(demo, "index.html"));
cpSync(join(root, "static", "ui.css"), join(demo, "ui.css"));
cpSync(modelPath, join(demo, "model.json"));
console.log("built dist/chrome, dist/firefox, dist/demo");
