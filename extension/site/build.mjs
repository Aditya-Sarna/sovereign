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
  ["five-kinds", "docs/taxonomy.md", "The five kinds of AI use"], ["suggestions", "docs/recommendations.md", "When Sovereign makes a suggestion"],
  ["privacy", "docs/privacy.md", "Privacy"],
];
// Drop research-only sections from the user docs.
const dropSections = (text, titles) => text.split(/\n(?=## )/).filter((sec) => !titles.some((t) => sec.startsWith(`## ${t}`))).join("\n");
const clean = (text) => dropSections(text, ["Decision tree for raters", "Inter-rater agreement"]).replace("a text-free pilot summary", "a summary without any message text").replace(" for the user's own review and for pilot summaries.", " so you can look back at it.");
const route = (s) => (s === "privacy" ? "/privacy" : `/${s}`);
const links = Object.fromEntries(DOCS.flatMap(([s, f]) => [[f, route(s)], [f.split("/")[1], route(s)], [`../${f}`, route(s)]]));

const site = {
  name: "Sovereign", tagline: "keep the skills you want to keep", url: "https://sovereign-ai-habits.vercel.app", repo: "https://github.com/Aditya-Sarna/sovereign", color: "#2f6f8f",
  nav: [{ href: "/", label: "Home" }, { href: "/#demo", label: "Try it" }, { href: "/#install", label: "Install" }, { href: "/five-kinds", label: "The five kinds" }, { href: "/suggestions", label: "Suggestions" }, { href: "/privacy", label: "Privacy" }],
  footer: `Sovereign · Free and open source (MIT) · Everything stays on your device. This site has no analytics and no cookies.`,
  css: `.shots{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(420px,100%),1fr));gap:28px;margin:8px 0 24px}.shot{margin:0}.shot img{display:block;width:100%;height:auto;border:1px solid var(--line);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.06)}.shot figcaption{font-size:14px;color:var(--muted);margin-top:8px}
.prob{display:grid;grid-template-columns:minmax(90px,170px) 1fr 3.2em;gap:10px;align-items:center;font-size:15px;margin:4px 0}.track{background:var(--code);border-radius:999px}.pct{text-align:right;font-variant-numeric:tabular-nums}
.hero{padding:12px 0 4px}.ex{font-size:14px;padding:6px 12px}`,
};

const home = `
${hero({"title": "Sovereign", "lede": "Keep the skills you want to keep.", "sub": "Sovereign is a browser extension that notices how you use AI assistants: looking things up, learning, or handing the work over. You choose what you want to keep doing yourself, and it tells you, gently and rarely, when that starts to slip. Everything stays on your device.", "facts": [["Works on", "ChatGPT, Claude, Gemini, Copilot, Le Chat and DeepSeek"], ["Languages", "English, Spanish, French and Chinese"], ["Privacy", "No server. Only the type of each message is stored, not the text"], ["Nudges", "None in the first week, then at most two a day, each easy to switch off"], ["Licence", "MIT"]], "actions": [["#demo", "Try it"], ["#install", "Install"]]})}

<section id="demo" class="card" aria-labelledby="demo-h">
<h2 id="demo-h">Try it</h2>
<p class="sub">Type something you might ask an AI assistant, in English, Spanish, French or Chinese, and see how Sovereign would file it. This runs on the page; nothing you type is sent anywhere.</p>
<label for="q">Your message</label>
<textarea id="q" rows="3">write my essay on the French Revolution</textarea>
<div class="row small" aria-label="Examples"><span class="muted">Or try:</span>
<button class="btn ex" type="button" data-ex="who wrote Pride and Prejudice">A quick fact</button>
<button class="btn ex" type="button" data-ex="能像给15岁学生那样给我解释一下光合作用吗？我想自己弄懂">Learning, in Chinese</button>
<button class="btn ex" type="button" data-ex="¿debería dejar mi trabajo?">A life decision, in Spanish</button>
<button class="btn ex" type="button" data-ex="je me sens tellement seule ce soir">Feeling low, in French</button></div>
<div id="out" class="out" aria-live="polite"><p class="muted">Loading…</p></div>
</section>

<h2>What you see</h2>
<div class="shots"><figure class="shot"><img src="/img/screenshot-1-weekly-review-1280.webp" srcset="/img/screenshot-1-weekly-review-640.webp 640w, /img/screenshot-1-weekly-review-1280.webp 1280w" sizes="(max-width: 700px) 100vw, 600px" width="1280" height="800" loading="lazy" decoding="async" alt="Sovereign's weekly review: a hand-off score of 33, down from 41 in the first week, and bars comparing this week's five kinds of AI use with the first week."><figcaption>Your weekly review: how much you handed over, compared with your first week (sample data).</figcaption></figure><figure class="shot"><img src="/img/screenshot-2-welcome-1280.webp" srcset="/img/screenshot-2-welcome-640.webp 640w, /img/screenshot-2-welcome-1280.webp 1280w" sizes="(max-width: 700px) 100vw, 600px" width="1280" height="800" loading="lazy" decoding="async" alt="Sovereign's welcome screen: a language menu, a privacy note, and checkboxes for the kinds of AI use you want to keep doing yourself."><figcaption>On day one you choose what you want to keep doing yourself.</figcaption></figure></div>

<h2>Five ways people use AI</h2>
<div class="grid">
<div class="card"><h3>Looking things up</h3><p>Facts and quick answers. Rarely a problem.</p></div>
<div class="card"><h3>Learning with help</h3><p>Explanations that leave you able to do it yourself next time.</p></div>
<div class="card"><h3>AI does the work</h3><p>The essay, the code, the hard email: work you might want to keep doing yourself.</p></div>
<div class="card"><h3>AI makes the decision</h3><p>Handing over choices about your own life.</p></div>
<div class="card"><h3>Emotional support</h3><p>Company and comfort. Sovereign never discourages it, and late at night it can point you to people who can help, if you want.</p></div>
</div>
<p>You decide which of these you want to keep doing yourself. Only those count towards your weekly picture, and only those can prompt a suggestion.</p>

<h2>How it works</h2>
<ol>
<li>When you send a message on ChatGPT, Claude, Gemini, Copilot, Le Chat or DeepSeek, Sovereign looks at what you typed. It never reads the AI's reply.</li>
<li>It sorts the message into one of the five kinds, on your device. It keeps the kind, not the words.</li>
<li>Once a week you see how your use is changing against the goals you set. For the first week it just watches. After that it may suggest something, at most twice a day, and every suggestion has "not now" and "turn off".</li>
</ol>

<h2 id="install">Install</h2>
<p>Sovereign isn't in the extension stores yet. Until it is, you can add it in under a minute:</p>
<div class="grid">
<div class="card"><h3>Chrome, Edge or Brave</h3><ol><li><a href="/downloads/sovereign-chrome-${version}.zip">Download Sovereign for Chrome</a> and unzip it.</li><li>Go to <code>chrome://extensions</code> and switch on Developer mode.</li><li>Click <strong>Load unpacked</strong> and choose the unzipped folder.</li></ol></div>
<div class="card"><h3>Firefox</h3><ol><li><a href="/downloads/sovereign-firefox-${version}.zip">Download Sovereign for Firefox</a> and unzip it.</li><li>Go to <code>about:debugging#/runtime/this-firefox</code>.</li><li>Click <strong>Load Temporary Add-on</strong> and choose <code>manifest.json</code>.</li></ol></div>
</div>

<h2>Your privacy</h2>
<p>Sovereign has no server and cannot connect to the internet. It only runs on the six AI sites, stores the kind of each message (not the message), and lets you export or delete everything at any time. <a href="/privacy">Read the privacy details</a>.</p>
`;


const docsIndex = `<h1>Documentation</h1><ul>${DOCS.map(([s, f, t]) => `<li><a href="/docs/${s}">${esc(t)}</a> <span class="muted small">(${f})</span></li>`).join("")}</ul>`;

const pages = [
  { path: "/", title: "Home", description: "Sovereign is a browser extension that shows how you use AI assistants and nudges you, rarely and gently, to keep the skills you care about. Everything stays on your device.", body: home, scripts: ["/demo.js"] },
  ...DOCS.map(([s, f, t]) => {
    const text = clean(readFileSync(join(repo, f), "utf8")).replace(/^# .*\n/, `# ${t}\n`);
    const first = text.split("\n").find((l) => l.trim() && !l.startsWith("#")) ?? t;
    return { path: s === "privacy" ? "/privacy" : `/${s}`, title: t, description: `${first.replace(/[*_`[\]()]/g, "").slice(0, 150)}`, body: md(text, { links }), prose: true };
  }),
];

rmSync(out, { recursive: true, force: true });
build(site, pages, out, { assets: [{ from: join(ext, "dist", "demo", "model.json"), to: "model.json" }, { from: join(here, "og.png"), to: "og.png" }, ...["screenshot-1-weekly-review", "screenshot-2-welcome"].flatMap((n) => [640, 1280].map((w) => ({ from: join(here, "img", `${n}-${w}.webp`), to: `img/${n}-${w}.webp` })))] });
await esbuild({ entryPoints: [join(here, "demo.ts")], outfile: join(out, "demo.js"), bundle: true, minify: true, format: "iife", target: "es2020", logLevel: "warning" });
execFileSync("mkdir", ["-p", join(out, "downloads")]);
for (const target of ["chrome", "firefox"]) execFileSync("zip", ["-qr", join(out, "downloads", `sovereign-${target}-${version}.zip`), "."], { cwd: join(ext, "dist", target) });
console.log(`built ${out}`);
