// node site/build.mjs -> site-dist/ (static website: landing page, classifier demo, docs, extension downloads)
// Run `npm run build` first (it produces dist/chrome, dist/firefox and the model).
import { build as esbuild } from "esbuild";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build, esc, md } from "./sitekit.mjs";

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
  brandIcon: '<span data-dots data-pattern="breathe" data-lattice="circle" data-size="20" data-color="#f592e2"></span>', name: "Sovereign", tagline: "keep the skills you want to keep", url: "https://sovereign-ai-habits.vercel.app", repo: "https://github.com/Aditya-Sarna/sovereign", color: "#2f6f8f",
  nav: [{ href: "/", label: "Home" }, { href: "/#demo", label: "Try it" }, { href: "/#install", label: "Install" }, { href: "/five-kinds", label: "The five kinds" }, { href: "/suggestions", label: "Suggestions" }, { href: "/privacy", label: "Privacy" }],
  footer: `Sovereign · Free and open source (MIT) · Everything stays on your device. This site has no analytics and no cookies.`,
  css: `.shots{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(420px,100%),1fr));gap:28px;margin:8px 0 24px}.shot{margin:0}.shot img{display:block;width:100%;height:auto;border:1px solid var(--line);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.06)}.shot figcaption{font-size:14px;color:var(--muted);margin-top:8px}
.prob{display:grid;grid-template-columns:minmax(90px,170px) 1fr 3.2em;gap:10px;align-items:center;font-size:15px;margin:4px 0}.track{background:var(--code);border-radius:999px}.pct{text-align:right;font-variant-numeric:tabular-nums}
.hero{padding:12px 0 4px}
${readFileSync(join(here, "theme.css"), "utf8")}`,
};

const D = (pattern, { lattice = "circle", size = 14, color, cls = "di" } = {}) =>
  `<span class="${cls}" data-dots data-pattern="${pattern}" data-lattice="${lattice}" data-size="${size}"${color ? ` data-color="${color}"` : ""}></span>`;
const letters = (w) => [...w].map((ch) => `<span>${ch}</span>`).join("");
const shot = (n, alt, cap) => `<figure class="shot"><img src="/img/${n}-1280.webp" srcset="/img/${n}-640.webp 640w, /img/${n}-1280.webp 1280w" sizes="(max-width: 700px) 100vw, 600px" width="1280" height="800" loading="lazy" decoding="async" alt="${alt}"><figcaption>${cap}</figcaption></figure>`;

const opening = `<section id="opening" class="opening" aria-labelledby="opening-h">
<div class="reel" aria-hidden="true">
<img class="first" src="/media/opening-first.webp" alt="" width="360" height="640" fetchpriority="high">
<img class="last" src="/media/opening-last.webp" alt="" width="360" height="640" loading="lazy">
<img class="anim" data-src="/media/opening.webp" alt="" width="360" height="640" decoding="async">
<span class="halftone"></span>
</div>
<button class="skip-intro" type="button" aria-label="Skip the intro">${D("progressRing", { size: 52, color: "#111111" })}<span class="t">SKIP</span></button>
<div class="title">
<h1 id="opening-h" class="mega" aria-label="Sovereign">${letters("SOVEREIGN")}</h1>
<p class="kicker">Keep the skills you want to keep. A browser extension that notices how you lean on AI, <b>on your device only</b>.</p>
<div class="cta"><a class="btn primary" href="#demo">${D("typing", { color: "#ffffff" })}Try it</a><a class="btn" href="#install">Install →</a></div>
</div>
<p class="corner bl">ChatGPT · Claude · Gemini<br>Copilot · Le Chat · DeepSeek</p>
<p class="corner br">No server · MIT<br>EN · ES · FR · ZH</p>
</section>`;

const KINDS = [["scan", "Looking things up", "Facts and quick answers. Rarely a problem."], ["spiral", "Learning with help", "Explanations that leave you able to do it yourself next time."],
  ["equalizer", "AI does the work", "The essay, the code, the hard email: work you might want to keep doing yourself."], ["radar", "AI makes the decision", "Handing over choices about your own life."],
  ["heartbeat", "Emotional support", "Company and comfort. Never discouraged, and late at night it can point you to people who can help."]];
const marquee = `<div class="marquee bleed" aria-hidden="true">${[0, 1].map(() => `<div class="mq">${[...KINDS.map((k) => k[1]), "Nothing leaves your device", "No server", "At most two nudges a day", "You choose what counts"].map((t) => `<span>${esc(t)}</span>`).join("")}</div>`).join("")}</div>`;

const home = `
${marquee}
<section class="sec" aria-labelledby="idea-h">
<p class="eyebrow" data-reveal><span class="n">01</span> The idea</p>
<div class="split">
<div><h2 id="idea-h" data-reveal>Lean on AI, on purpose</h2>
<p class="statement" data-reveal="1">Sovereign notices how you use AI assistants: looking things up, learning, or <em>handing the work over</em>. You choose what you want to keep doing yourself, and it tells you, gently and rarely, when that starts to slip.</p></div>
<div class="facts2">
<div class="fact p" data-reveal="1"><b>Works on</b><p>ChatGPT, Claude, Gemini, Copilot, Le Chat and DeepSeek.</p></div>
<div class="fact m" data-reveal="2"><b>Languages</b><p>English, Spanish, French and Chinese.</p></div>
<div class="fact c" data-reveal="3"><b>Privacy</b><p>No server. Only the kind of each message is stored, never the words.</p></div>
<div class="fact w" data-reveal="4"><b>Nudges</b><p>None in the first week, then at most two a day, each easy to switch off.</p></div>
</div></div>
</section>

<section id="demo" class="demo-sec bleed" aria-labelledby="demo-h">
<p class="eyebrow" data-reveal><span class="n">02</span> Try it</p>
<h2 id="demo-h" data-reveal>How would it file this?</h2>
<p class="sub" data-reveal>Type something you might ask an AI assistant, in English, Spanish, French or Chinese. This runs on the page; nothing you type is sent anywhere.</p>
<div data-reveal>
<label for="q">Your message</label>
<textarea id="q" rows="3">write my essay on the French Revolution</textarea>
<div class="row small" aria-label="Examples"><span class="muted">Or try:</span>
<button class="btn ex" type="button" data-ex="who wrote Pride and Prejudice">A quick fact</button>
<button class="btn ex" type="button" data-ex="能像给15岁学生那样给我解释一下光合作用吗？我想自己弄懂">Learning, in Chinese</button>
<button class="btn ex" type="button" data-ex="¿debería dejar mi trabajo?">A life decision, in Spanish</button>
<button class="btn ex" type="button" data-ex="je me sens tellement seule ce soir">Feeling low, in French</button></div>
<div id="out" class="out" aria-live="polite"><p class="muted">Loading…</p></div>
</div>
</section>

<section class="sec" aria-labelledby="kinds-h">
<p class="eyebrow" data-reveal><span class="n">03</span> Five kinds of use</p>
<h2 id="kinds-h" data-reveal>You decide what counts</h2>
<p class="statement" data-reveal>Pick the kinds you want to keep doing yourself. Only those count towards your weekly picture, and only those can prompt a suggestion.</p>
<div class="kinds">${KINDS.map(([pat, t, d], i) => `<div class="kind" data-reveal="${i}">${D(pat, { size: 30, color: "#111111" })}<b>${esc(t)}</b><p>${esc(d)}</p></div>`).join("")}</div>
</section>

<section class="see bleed" aria-labelledby="see-h">
<p class="eyebrow" data-reveal><span class="n">04</span> What you see</p>
<h2 id="see-h" data-reveal>Once a week, a mirror</h2>
<div class="shots"><div data-reveal>${shot("screenshot-1-weekly-review", "Sovereign's weekly review: a hand-off score of 33, down from 41 in the first week, and bars comparing this week's five kinds of AI use with the first week.", "Your weekly review: how much you handed over, compared with your first week (sample data).")}</div><div data-reveal="1">${shot("screenshot-2-welcome", "Sovereign's welcome screen: a language menu, a privacy note, and checkboxes for the kinds of AI use you want to keep doing yourself.", "On day one you choose what you want to keep doing yourself.")}</div></div>
</section>

<section id="install" class="sec" aria-labelledby="install-h">
<p class="eyebrow" data-reveal><span class="n">05</span> Install</p>
<h2 id="install-h" data-reveal>Under a minute</h2>
<p class="statement" data-reveal>Sovereign isn't in the extension stores yet. Until it is, add it by hand:</p>
<div class="installs">
<div class="inst" data-reveal><h3>Chrome, Edge, Brave</h3><ol><li>Download Sovereign for Chrome and unzip it.</li><li>Go to <code>chrome://extensions</code> and switch on Developer mode.</li><li>Click <strong>Load unpacked</strong> and choose the unzipped folder.</li></ol><a class="btn primary" href="/downloads/sovereign-chrome-${version}.zip">${D("progress", { lattice: "bar", size: 6, color: "#ffffff" })}Download for Chrome</a></div>
<div class="inst" data-reveal="1"><h3>Firefox</h3><ol><li>Download Sovereign for Firefox and unzip it.</li><li>Go to <code>about:debugging#/runtime/this-firefox</code>.</li><li>Click <strong>Load Temporary Add-on</strong> and choose <code>manifest.json</code>.</li></ol><a class="btn primary" href="/downloads/sovereign-firefox-${version}.zip">${D("progress", { lattice: "bar", size: 6, color: "#ffffff" })}Download for Firefox</a></div>
</div>
</section>

<section class="privacy bleed" aria-labelledby="priv-h">
<p class="eyebrow" data-reveal><span class="n">06</span> Your privacy</p>
<h2 id="priv-h" data-reveal>Nothing leaves your device</h2>
<p class="big" data-reveal>Sovereign has no server and cannot connect to the internet. It only runs on the six AI sites, stores the kind of each message (not the message), and lets you export or delete everything at any time. <a href="/privacy">Read the privacy details →</a></p>
</section>

<section class="closing" aria-hidden="true"><p class="wordmark">SOVEREIGN</p></section>
`;


const docsIndex = `<h1>Documentation</h1><ul>${DOCS.map(([s, f, t]) => `<li><a href="/docs/${s}">${esc(t)}</a> <span class="muted small">(${f})</span></li>`).join("")}</ul>`;

const pages = [
  { path: "/", title: "Home", description: "Sovereign is a browser extension that shows how you use AI assistants and nudges you, rarely and gently, to keep the skills you care about. Everything stays on your device.", body: home, scripts: ["/demo.js"], lead: opening, bodyClass: "home" },
  ...DOCS.map(([s, f, t]) => {
    const text = clean(readFileSync(join(repo, f), "utf8")).replace(/^# .*\n/, `# ${t}\n`);
    const first = text.split("\n").find((l) => l.trim() && !l.startsWith("#")) ?? t;
    return { path: s === "privacy" ? "/privacy" : `/${s}`, title: t, description: `${first.replace(/[*_`[\]()]/g, "").slice(0, 150)}`, body: md(text, { links }), prose: true };
  }),
];

rmSync(out, { recursive: true, force: true });
// Dots Engine and IBM Plex Mono live in site/static (from the shared studio kit, committed here).
// Minecraftia is free for personal use, so it is served on the site but kept out of this repository.
const studio = join(repo, "..", "_studio", "build.mjs");
if (existsSync(studio)) execFileSync("node", [studio, join(here, "static")], { stdio: "ignore" });
build(site, pages, out, { assets: [{ from: join(ext, "dist", "demo", "model.json"), to: "model.json" }, { from: join(here, "og.png"), to: "og.png" }, ...["screenshot-1-weekly-review", "screenshot-2-welcome"].flatMap((n) => [640, 1280].map((w) => ({ from: join(here, "img", `${n}-${w}.webp`), to: `img/${n}-${w}.webp` })))] });
cpSync(join(here, "static"), out, { recursive: true });
if (existsSync(join(here, "private-fonts"))) cpSync(join(here, "private-fonts"), join(out, "fonts"), { recursive: true });
cpSync(join(here, "media"), join(out, "media"), { recursive: true });
for (const f of readdirSync(out).filter((x) => x.endsWith(".html"))) {
  const file = join(out, f);
  writeFileSync(file, readFileSync(file, "utf8").replace("</body>", '<script type="module" src="/dots.js"></script>\n<script type="module" src="/studio.js"></script>\n</body>'));
}
await esbuild({ entryPoints: [join(here, "studio.js")], outfile: join(out, "studio.js"), bundle: true, minify: true, format: "esm", target: "es2022", logLevel: "warning" });
await esbuild({ entryPoints: [join(here, "demo.ts")], outfile: join(out, "demo.js"), bundle: true, minify: true, format: "iife", target: "es2020", logLevel: "warning" });
execFileSync("mkdir", ["-p", join(out, "downloads")]);
for (const target of ["chrome", "firefox"]) execFileSync("zip", ["-qr", join(out, "downloads", `sovereign-${target}-${version}.zip`), "."], { cwd: join(ext, "dist", target) });
console.log(`built ${out}`);
