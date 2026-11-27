// node site/build.mjs -> site-dist/ (static website: landing page, classifier demo, docs, extension downloads)
// Run `npm run build` first (it produces dist/chrome, dist/firefox and the model).
import { build as esbuild } from "esbuild";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build, esc, hero, md } from "./sitekit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const ext = join(here, "..");
const repo = join(ext, "..");
const out = join(ext, "site-dist");
const version = JSON.parse(readFileSync(join(ext, "package.json"), "utf8")).version;
if (!existsSync(join(ext, "dist", "chrome", "manifest.json"))) throw new Error("run `npm run build` first");

const DOCS = [
  ["taxonomy", "docs/taxonomy.md", "Taxonomy"], ["recommendations", "docs/recommendations.md", "Recommendation rules"],
  ["privacy", "docs/privacy.md", "Privacy"], ["methods", "docs/methods.md", "Methods and limits"],
  ["classifier-report", "docs/classifier-report.md", "Classifier report"], ["rater-guide", "docs/rater-guide.md", "Rater guide"],
  ["pilot-protocol", "pilot/protocol.md", "Pilot protocol"], ["pilot-consent", "pilot/consent.md", "Pilot consent"], ["pilot-surveys", "pilot/surveys.md", "Pilot surveys"],
];
const links = Object.fromEntries(DOCS.flatMap(([s, f]) => [[f, `/docs/${s}`], [f.split("/")[1], `/docs/${s}`], [`../${f}`, `/docs/${s}`]]));

const site = {
  name: "Sovereign", tagline: "notice when AI help turns into dependency", url: "https://sovereign-ai-habits.vercel.app", color: "#2f6f8f",
  nav: [{ href: "/", label: "Home" }, { href: "/#demo", label: "Try it" }, { href: "/#install", label: "Install" }, { href: "/docs", label: "Docs" }, { href: "/docs/privacy", label: "Privacy" }],
  footer: `Sovereign ${version} · MIT licence · Runs entirely on your device; this site has no analytics and sets no cookies.`,
  css: `.prob{display:grid;grid-template-columns:minmax(90px,170px) 1fr 3.2em;gap:10px;align-items:center;font-size:15px;margin:4px 0}.track{background:var(--code);border-radius:1px}.pct{text-align:right;font-variant-numeric:tabular-nums}
.hero{padding:12px 0 4px}.ex{font-size:14px;padding:6px 12px}`,
};

const home = `
${hero({"title": "Sovereign", "lede": "Keep the skills you want to keep.", "sub": "Sovereign is a browser extension that notices how you use AI assistants: looking things up, learning, or handing the work over. You choose what you want to keep doing yourself, and it tells you, gently and rarely, when that starts to slip. Everything stays on your device.", "facts": [["Works on", "ChatGPT, Claude, Gemini, Copilot, Le Chat and DeepSeek"], ["Languages", "English, Spanish, French and Chinese"], ["Privacy", "No server. Only the type of each message is stored, not the text"], ["Nudges", "None in the first week, then at most two a day, each easy to switch off"], ["Licence", "MIT"]], "actions": [["#demo", "Try the classifier"], ["#install", "Install"]]})}

<section id="demo" class="card" aria-labelledby="demo-h">
<h2 id="demo-h">Try the classifier</h2>
<p class="sub">Type something you might ask an AI assistant, in English, Spanish, French or Chinese. The same small model the extension ships with sorts it, right here on this page. Nothing is sent anywhere.</p>
<label for="q">Message</label>
<textarea id="q" rows="3">write my essay on the French Revolution</textarea>
<div class="row small" aria-label="Examples"><span class="muted">Examples:</span>
<button class="btn ex" type="button" data-ex="who wrote Pride and Prejudice">Lookup (EN)</button>
<button class="btn ex" type="button" data-ex="能像给15岁学生那样给我解释一下光合作用吗？我想自己弄懂">Learning (ZH)</button>
<button class="btn ex" type="button" data-ex="¿debería dejar mi trabajo?">Delegation (ES)</button>
<button class="btn ex" type="button" data-ex="je me sens tellement seule ce soir">Emotional (FR)</button></div>
<div id="out" class="out" aria-live="polite"><p class="muted">Loading the model…</p></div>
</section>

<h2>Five ways people use AI</h2>
<div class="grid">
<div class="card"><h3>Lookup</h3><p>Facts and quick answers. Rarely a problem.</p></div>
<div class="card"><h3>Learning</h3><p>Explanations that leave you able to do it yourself next time.</p></div>
<div class="card"><h3>Substitution</h3><p>The AI does work you meant to do: the essay, the code, the hard email.</p></div>
<div class="card"><h3>Delegation</h3><p>Handing over decisions about your own life.</p></div>
<div class="card"><h3>Emotional</h3><p>Support and company. Never discouraged; with your consent, late at night Sovereign can point to people and helplines.</p></div>
</div>
<p class="muted small">You choose which kinds you want to keep doing yourself. Only those count fully in your weekly reliance index and can trigger suggestions. <a href="/docs/taxonomy">Read the taxonomy</a>.</p>

<h2>How it works</h2>
<ol>
<li>When you press Enter on ChatGPT, Claude, Gemini, Copilot, Le Chat or DeepSeek, the extension reads the prompt you typed (never the AI's reply).</li>
<li>An on-device classifier (character n-grams and an int8 linear model) labels it. Only the label is stored, in your browser; the text is not kept by default.</li>
<li>Transparent rules decide whether a suggestion is useful. The first 7 days are a silent baseline; after that, at most 2 suggestions a day, each with "not now", "not for this kind of task" and "turn off". <a href="/docs/recommendations">See the rules</a>.</li>
</ol>

<h2 id="install">Install</h2>
<p>Sovereign is not yet in the Chrome Web Store or Firefox Add-ons. You can load the developer build:</p>
<div class="grid">
<div class="card"><h3>Chrome, Edge, Brave</h3><ol><li><a href="/downloads/sovereign-chrome-${version}.zip">Download the Chrome build</a> and unzip it.</li><li>Open <code>chrome://extensions</code> and turn on Developer mode.</li><li>Choose <strong>Load unpacked</strong> and select the unzipped folder.</li></ol></div>
<div class="card"><h3>Firefox 115+</h3><ol><li><a href="/downloads/sovereign-firefox-${version}.zip">Download the Firefox build</a> and unzip it.</li><li>Open <code>about:debugging#/runtime/this-firefox</code>.</li><li>Choose <strong>Load Temporary Add-on</strong> and pick <code>manifest.json</code>.</li></ol></div>
</div>
<p class="muted small">Permissions: only <code>alarms</code>, plus content scripts on the six AI sites. The extension's security policy blocks all network access, and the test suite fails if any bundle contains network code.</p>

<h2>How accurate it is</h2>
<div class="table"><table><thead><tr><th>Set</th><th>EN</th><th>ES</th><th>FR</th><th>ZH</th><th>All</th></tr></thead><tbody>
<tr><td>Test v2 (120 hand-written messages, used once)</td><td>1.00</td><td>0.93</td><td>0.83</td><td>0.93</td><td><strong>0.925</strong></td></tr>
<tr><td>Dev v1 (160 hand-written, inspected during development)</td><td></td><td></td><td></td><td></td><td>0.85</td></tr></tbody></table></div>
<p class="note">These numbers are optimistic. The training templates and test messages were written by the same author, and there is no inter-rater agreement study yet. Real messages will be harder. <a href="/docs/methods">Read the methods and limits</a>.</p>

<h2>What is done, and what is not</h2>
<p>Built and tested (41 automated tests): the extension, classifier, dashboard, onboarding, popup, this demo, the docs and the pilot kit.</p>
<p><strong>Not yet done:</strong> checking the capture on each live AI site (selectors are best-effort), native-speaker review of the Spanish, French and Chinese text, the inter-rater study, store submission, and the pilot itself.</p>
`;

const docsIndex = `<h1>Documentation</h1><ul>${DOCS.map(([s, f, t]) => `<li><a href="/docs/${s}">${esc(t)}</a> <span class="muted small">(${f})</span></li>`).join("")}</ul>`;

const pages = [
  { path: "/", title: "Home", description: "A privacy-first browser extension that classifies your AI prompts on your device and helps you notice when support turns into dependency. Try the classifier in your browser.", body: home, scripts: ["/demo.js"] },
  { path: "/docs", title: "Documentation", description: "Sovereign documentation: taxonomy, recommendation rules, privacy, methods and limits, classifier report, rater guide and pilot kit.", body: docsIndex, prose: true },
  ...DOCS.map(([s, f, t]) => {
    const text = readFileSync(join(repo, f), "utf8");
    const first = text.split("\n").find((l) => l.trim() && !l.startsWith("#")) ?? t;
    return { path: `/docs/${s}`, title: t, description: `Sovereign: ${t}. ${first.replace(/[*_`[\]()]/g, "").slice(0, 120)}`, body: md(text, { links }), prose: true };
  }),
];

rmSync(out, { recursive: true, force: true });
build(site, pages, out, { assets: [{ from: join(ext, "dist", "demo", "model.json"), to: "model.json" }, { from: join(here, "og.png"), to: "og.png" }] });
await esbuild({ entryPoints: [join(here, "demo.ts")], outfile: join(out, "demo.js"), bundle: true, minify: true, format: "iife", target: "es2020", logLevel: "warning" });
execFileSync("mkdir", ["-p", join(out, "downloads")]);
for (const target of ["chrome", "firefox"]) execFileSync("zip", ["-qr", join(out, "downloads", `sovereign-${target}-${version}.zip`), "."], { cwd: join(ext, "dist", target) });
console.log(`built ${out}`);
