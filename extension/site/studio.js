// Page motion for the Sovereign site: the opening animation plays twice, then the title; plus scroll reveals.
const INTRO = 6; // seconds: two loops of the 3-second animation
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const whenDots = (fn) => (window.dots ? fn() : document.addEventListener("dots:ready", fn, { once: true }));

const op = document.getElementById("opening");
if (op) {
  op.classList.add("js");
  const anim = op.querySelector(".anim");
  const ring = op.querySelector(".skip-intro [data-dots]");
  let seen = false;
  try { seen = sessionStorage.getItem("sovereign-intro") === "1"; } catch { /* storage blocked */ }
  let raf = 0;
  const finish = () => {
    if (op.classList.contains("titled")) return;
    cancelAnimationFrame(raf);
    op.classList.add("titled");
    document.body.classList.add("titled");
    document.body.classList.remove("intro");
    try { sessionStorage.setItem("sovereign-intro", "1"); } catch { /* storage blocked */ }
    whenDots(() => window.dots.scan());
  };
  if (still || seen || !anim) {
    finish();
  } else {
    document.body.classList.add("intro");
    const start = () => {
      const t0 = performance.now();
      const tick = (now) => {
        const t = (now - t0) / 1000;
        if (ring) whenDots(() => window.dots.set(ring, { value: Math.min(1, t / INTRO) }));
        if (t >= INTRO) finish(); else raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    // The poster frame paints first; the animation loads after the page, and the intro starts once it can play.
    anim.addEventListener("load", () => { op.classList.add("playing"); start(); }, { once: true });
    anim.addEventListener("error", finish, { once: true });
    const load = () => { anim.src = anim.dataset.src; };
    if (document.readyState === "complete") load(); else addEventListener("load", load, { once: true });
    setTimeout(finish, (INTRO + 5) * 1000); // never trap anyone behind a slow download
    op.querySelector(".skip-intro")?.addEventListener("click", finish);
    addEventListener("keydown", (e) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") finish(); }, { once: true });
    addEventListener("wheel", finish, { once: true, passive: true });
    addEventListener("touchmove", finish, { once: true, passive: true });
  }
}

const items = document.querySelectorAll("[data-reveal]");
if (items.length && !still && "IntersectionObserver" in window) {
  document.documentElement.classList.add("reveal-on");
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
  }, { rootMargin: "0px 0px -8% 0px" });
  items.forEach((el) => { el.style.transitionDelay = `${(Number(el.dataset.reveal) || 0) * 90}ms`; io.observe(el); });
}
