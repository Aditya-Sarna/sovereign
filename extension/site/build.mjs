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
  nav: [{ href: "/", label: "Home" }, { href: "/#demo", label: "Try it" }, { href: "/#install", label: "Install" }, { href: "/five-kinds", label: "The five kinds" }, { href: "/suggestions", label: "Suggestions" }, { href: "/privacy", label: "Privacy" }, { href: "/accuracy", label: "Accuracy" }, { href: "/label", label: "Help measure" }],
  csp: { media: true },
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
<video class="anim" muted playsinline preload="auto" disablepictureinpicture src="/media/opening.mp4"></video>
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
<section class="story" aria-labelledby="idea-h">
<div class="story-head"><p class="eyebrow" data-reveal><span class="n">01</span> A week with Sovereign</p>
<h2 id="idea-h" data-reveal>Lean on AI, on purpose</h2>
<p class="statement" data-reveal="1">Sovereign notices how you use AI assistants and tells you, gently and rarely, when you start <em>handing over</em> the things you said you want to keep doing yourself. Here is a week.</p></div>
<div class="story-vis" aria-hidden="true"><div class="frame"><span data-dots data-pattern="breathe" data-lattice="circle" data-size="240" data-color="#f592e2"></span></div><p class="story-count">01 / 05</p><p class="story-cap"></p></div>
<ol class="story-steps">
<li data-step data-pattern="breathe" data-color="#e07ccc" data-cap="Goal · keep writing"><p class="when">Day 1</p><h3>You choose what to keep</h3><p>You tick "AI does the work" for writing. Only the kinds you choose ever count towards your picture or prompt a suggestion.</p></li>
<li data-step data-pattern="scan" data-color="#0373cb" data-cap="Silent week · no nudges"><p class="when">Days 1 to 7</p><h3>It just watches</h3><p>Each message you send on ChatGPT, Claude, Gemini, Copilot, Le Chat or DeepSeek is sorted into one of five kinds, on your device. It keeps the kind, never the words.</p></li>
<li data-step data-pattern="equalizer" data-color="#c4902c" data-cap="AI does the work × 3"><p class="when">Day 9</p><h3>Three essays in a row</h3><p>"Write my essay on the French Revolution." Then two more. Sovereign files each one as the AI doing the work.</p></li>
<li data-step data-pattern="pulse" data-color="#e07ccc" data-cap="One nudge · not now · turn off"><p class="when">Day 10</p><h3>One gentle nudge</h3><p>"Want to draft this one yourself first?" At most two a day, each with "not now" and "turn off". Emotional support is never discouraged.</p></li>
<li data-step data-pattern="progress" data-value="0.33" data-color="#0373cb" data-cap="Hand-off score 33 · first week 41"><p class="when">Sunday</p><h3>Your weekly mirror</h3><p>A short review of how much you handed over compared with your first week (sample data). Nothing leaves your device, and you can delete everything at any time.</p></li>
</ol>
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

<section class="finale bleed" aria-label="Sovereign"><span class="field"><span data-dots data-pattern="plasma" data-cols="48" data-rows="14" data-size="300" data-colors="#f592e2,#e3ac3c,#ffffff"></span></span><div class="inner"><p class="name" aria-hidden="true">Sovereign</p><p class="sub">Keep the skills you want to keep.</p><p><a class="btn primary" href="#install">Install it</a></p></div></section>
`;


const docsIndex = `<h1>Documentation</h1><ul>${DOCS.map(([s, f, t]) => `<li><a href="/docs/${s}">${esc(t)}</a> <span class="muted small">(${f})</span></li>`).join("")}</ul>`;


const labelPage = `<h1>Help us measure Sovereign</h1>
<p class="statement">Sovereign sorts each message you send an AI assistant into one of five kinds. To know how often it gets that right on real messages, people other than its author need to label real messages too. This takes about 15 minutes for 50 messages.</p>
<p class="small muted">The messages come from WildChat, a public research dataset of real chatbot conversations (Zhao et al., 2024, ODC-BY), filtered for toxicity. Your labels stay in this browser until you download them. Nothing is sent anywhere.</p>
<div class="ctl"><div><label for="lbl-rater">Your initials (optional)</label><input id="lbl-rater" type="text" maxlength="40" autocomplete="off"></div><div><label for="lbl-set">Message set</label><select id="lbl-set"></select></div><button class="btn primary" type="button" id="lbl-start">Start labelling</button></div>
<p class="small muted">Not sure what each kind means? Read <a href="/five-kinds">the five kinds</a> first. Label what the person asked for, not what you think of it.</p>
<div id="lbl-app" hidden>
<p id="lbl-progress" class="px" role="status" aria-live="polite"></p><progress id="lbl-bar" value="0" max="50"></progress>
<div id="lbl-task"><p class="small muted">Language: <span id="lbl-lang"></span></p><blockquote id="lbl-text" class="lbl-text"></blockquote>
<div id="lbl-buttons" class="lbl-buttons" aria-label="Choose a kind (keys 1 to 6)"></div>
<p><button class="btn small" type="button" id="lbl-back">Back one</button></p></div>
<div id="lbl-done" hidden><p class="statement">Thank you. Download your labels and send the file to the project.</p><p><button class="btn primary" type="button" id="lbl-download">Download my labels</button></p></div>
</div>`;

const pages = [
  { path: "/", title: "Home", description: "Sovereign is a browser extension that shows how you use AI assistants and nudges you, rarely and gently, to keep the skills you care about. Everything stays on your device.", body: home, scripts: ["/demo.js"], lead: opening, bodyClass: "home" },
  ...(existsSync(join(repo, "model", "realworld", "report.md")) ? [{ path: "/accuracy", title: "How accurate is it?", description: "How often Sovereign files real people's messages the way independent raters do, in four languages, with every limitation stated.", body: md(readFileSync(join(repo, "model", "realworld", "report.md"), "utf8"), { links }), prose: true }] : []),
  { path: "/label", title: "Help us measure Sovereign", description: "Label 50 real chatbot messages in your browser so Sovereign's accuracy can be measured by people other than its author.", body: labelPage, scripts: ["/label.js"] },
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
await esbuild({ entryPoints: [join(here, "label.ts")], outfile: join(out, "label.js"), bundle: true, minify: true, format: "iife", target: "es2020", logLevel: "warning" });
// The labelling set: the same 400 real WildChat messages the classifier is evaluated on (ODC-BY), shuffled into sets of 50.
{
  const rows = readFileSync(join(repo, "model", "realworld", "wildchat_sample.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  let x = 12345; const rnd = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
  writeFileSync(join(out, "label-set.json"), JSON.stringify(rows));
}
await esbuild({ entryPoints: [join(here, "demo.ts")], outfile: join(out, "demo.js"), bundle: true, minify: true, format: "iife", target: "es2020", logLevel: "warning" });
execFileSync("mkdir", ["-p", join(out, "downloads")]);
for (const target of ["chrome", "firefox"]) execFileSync("zip", ["-qr", join(out, "downloads", `sovereign-${target}-${version}.zip`), "."], { cwd: join(ext, "dist", target) });
console.log(`built ${out}`);
