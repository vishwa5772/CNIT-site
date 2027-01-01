const $ = id => document.getElementById(id);
const ride = $("ride"), hero = $("hero"), caps = [...document.querySelectorAll(".cap")], dots = [...$("pipe").children];
const LAST = 7, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let world = null, step = -1, resolved = false, auto = 0;

// ---- The ride: page scroll drives the 3D scene
const span = () => ride.offsetHeight - innerHeight;
const place = () => Math.min(LAST + .3, Math.max(0, (scrollY - ride.offsetTop) / span() * (LAST + .3)));
const yOf = v => ride.offsetTop + v / (LAST + .3) * span();
const sync = () => world?.go(Math.min(LAST, place()));
addEventListener("scroll", sync, { passive: true });
addEventListener("resize", sync);

const show = p => {
  const o = Math.max(0, 1 - p / .1);
  hero.style.opacity = o; hero.style.visibility = o ? "visible" : "hidden";
  const near = Math.round(p), s = p > .14 && Math.abs(p - near) < .33 ? near : -1;
  if (s !== step) { caps.forEach((c, i) => c.classList.toggle("on", i === s)); step = s; }
  dots.forEach((d, i) => { d.className = i === near ? (i === 6 && !resolved ? "fail" : "now") : i < near ? "done" : ""; });
};
const toast = text => { const t = $("toast"); t.textContent = text; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2200); };
const fixed = v => { resolved = v; const b = $("rollback"); b.textContent = v ? "Resolved at 03:11" : "Roll back the release"; b.disabled = v; if (v) toast("Rolled back. Errors are falling."); };

const stop = () => { cancelAnimationFrame(auto); auto = 0; };
const glide = (to, ms, then) => {
  stop();
  if (calm) { scrollTo(0, to); then?.(); return; }
  const from = scrollY, t0 = performance.now();
  const tick = now => { const k = Math.min(1, (now - t0) / ms), e = k * k * (3 - 2 * k); scrollTo(0, from + (to - from) * e); auto = k < 1 ? requestAnimationFrame(tick) : 0; if (k === 1) then?.(); };
  auto = requestAnimationFrame(tick);
};
for (const e of ["wheel", "touchstart", "keydown", "pointerdown"]) addEventListener(e, stop, { passive: true });
$("push").addEventListener("click", () => glide(yOf(1), 3800));
dots.forEach((d, i) => d.firstChild.addEventListener("click", () => glide(yOf(i), 1400)));
$("rollback").addEventListener("click", () => world?.fix());
$("chaos").addEventListener("click", () => { world?.killOne(); toast("Pod killed. Kubernetes is replacing it."); });

(async () => {
  try {
    await Promise.race([document.fonts.load("750 40px Archivo"), new Promise(r => setTimeout(r, 2500))]);
    const { start } = await import("./world.js");
    world = start($("world"), { progress: show, fixed, killed: () => toast("Pod killed. Kubernetes is replacing it.") });
    world.jump(Math.min(LAST, place()));
  } catch (e) { console.warn("3D scene unavailable:", e); document.documentElement.classList.add("no3d"); }
})();

// ---- Links: open a training, preselect the enquiry topic
const openTrack = id => { const d = $(id); if (d?.matches("details")) { filter("", "all"); $("q").value = ""; d.open = true; } };
document.addEventListener("click", e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  openTrack(a.hash.slice(1));
  if (a.dataset.topic) $("f-topic").value = a.dataset.topic;
});
document.querySelectorAll(".track").forEach(d => d.addEventListener("toggle", () => { if (d.open) document.querySelectorAll(".track[open]").forEach(o => { if (o !== d) o.open = false; }); }));

// ---- Finder
let who = "all";
function filter(q, w) {
  who = w;
  const words = q.toLowerCase().split(/\s+/).filter(x => x.length > 1);
  let n = 0;
  for (const [id, kind] of [["learn", "learn"], ["solutions", "company"]]) {
    let k = 0;
    $(id).querySelectorAll(".item").forEach(i => {
      const text = (i.textContent + " " + (i.dataset.k || "") + (kind === "learn" ? " training course learn placement job" : " company service")).toLowerCase();
      const ok = (w === "all" || w === kind) && words.every(x => text.includes(x));
      i.hidden = !ok; if (ok) k++;
    });
    $(id).hidden = !k; n += k;
  }
  $("none").hidden = n > 0;
  $("count").textContent = words.length ? `${n} ${n === 1 ? "match" : "matches"}` : "";
  document.querySelectorAll("[data-show]").forEach(b => b.setAttribute("aria-pressed", b.dataset.show === w));
}
$("q").addEventListener("input", e => filter(e.target.value, who));
document.querySelectorAll("[data-show]").forEach(b => b.addEventListener("click", () => filter($("q").value, b.dataset.show)));
openTrack(location.hash.slice(1));

// ---- Terminal. Output is built from [text, class, href] parts
const TR = [["devops", "DevOps"], ["devsecops", "DevSecOps"], ["sre", "SRE"], ["platform", "Platform engineering"], ["mlops", "MLOps"], ["llmops", "LLMOps"], ["aiops", "AIOps"]];
const SV = [...document.querySelectorAll(".sols h4")].map(h => h.textContent);
const log = $("log"), past = []; let back = 0;
const print = (...parts) => { for (const p of parts) { const [t, c, h] = Array.isArray(p) ? p : [p]; const n = document.createElement(h ? "a" : c === "g" ? "b" : "span"); if (h) n.href = h; else if (c) n.className = c; n.textContent = t; log.append(n); } log.append("\n"); };
const CMD = [
  [/^(help|man|\?|cnit( --?help)?)$/, () => { print("Things you can run here:"); [["kubectl get pods -n trainings", "list the trainings"], ["kubectl describe pod sre", "open one syllabus"], ["terraform plan", "see what we do for companies"], ["cnit enquire", "talk to us"], ["git push", "ride the pipeline again"], ["clear", "start over"]].forEach(([a, b]) => print([a, "g"], "  " + b)); print("There are a few you already know by heart, too."); }],
  [/^(kubectl|k) get (po|pods?|all)\b/, () => { print("NAME         READY  STATUS"); TR.forEach(([id]) => print([id.padEnd(13), "", "#" + id], "1/1    ", ["Running", "g"])); }],
  [/^(kubectl|k) (describe|logs)( (po|pod))?[ /]+(\w+)/, m => { const t = TR.find(t => m[5] === t[0]); if (!t) return print([`Error from server (NotFound): pods "${m[5]}" not found`, "r"]); document.querySelectorAll(`#${t[0]} dt`).forEach(d => print("- " + d.textContent)); print(["Open the " + t[1] + " syllabus", "", "#" + t[0]]); }],
  [/^(kubectl|k) delete\b/, () => print(["pod deleted", "y"], "\n...and it's back. ReplicaSets don't give up easily.")],
  [/^(terraform|tofu) (plan|apply)/, m => { SV.forEach(s => print(["  + ", "g"], s)); print(`\nPlan: ${SV.length} to add, 0 to change, `, ["0 to destroy", "g"], "."); print(["Tell us which one you need", "", "#contact"]); }],
  [/^(terraform|tofu) destroy/, () => print(["Error: ", "r"], "not on a Friday. Not on any day, without a second reviewer.")],
  [/^cnit (enquire|hire|contact)|^(contact|hire)$/, () => print(["Open the enquiry form", "", "#contact"])],
  [/^git push.*(-f|--force)/, () => print(["! [rejected] ", "r"], "main is protected. You'll thank us later.")],
  [/^git push/, () => { print("Everything up-to-date. Running the pipeline..."); setTimeout(() => glide(ride.offsetTop, 900, () => glide(yOf(1), 3800)), 600); }],
  [/^git blame/, () => print("a1b9f3c (you, 2 years ago)  # temporary fix, remove later")],
  [/^git (status|log)/, () => print("On branch main\nnothing to commit, working tree clean. Enjoy it.")],
  [/^sudo\b/, () => print("you is not in the sudoers file. This incident will be reported.")],
  [/^rm\b/, () => print(["rm: ", "r"], "restoring from backup... you do test your restores, right?")],
  [/^(vim?|nano|emacs)\b/, () => print("You're in. Press Esc, then :q! and hope. (We let you out this time.)")],
  [/^:?q!?$|^:wq$|^exit$/, () => print("There is no exit, only on-call handover.")],
  [/^docker\b/, () => print("It works on my machine, so we shipped the machine.")],
  [/^(nslookup|dig|ping)\b/, () => print("It was DNS.")],
  [/^uptime/, () => print("99.9%, which leaves 43 minutes a month. Spend them wisely.")],
  [/^ls/, () => print(["trainings/", "", "#learn"], "  ", ["solutions/", "", "#solutions"], "  ", ["placement/", "", "#placement"], "  final-v2-REAL.yaml")],
  [/^cat\b.*ya?ml/, () => print(["error: ", "r"], "line 14: found character that cannot start any token. It was a tab.")],
  [/^whoami/, () => print("Someone who reads logs for fun.")],
  [/^ansible/, () => print(["ok=7  changed=0  unreachable=0  failed=0", "g"])],
  [/^echo (.*)/, (m, raw) => print(raw.slice(5))]
];
const run = raw => {
  raw = raw.trim(); if (!raw) return;
  past.push(raw); back = past.length;
  print(["you@cnit:~$ ", "g"], raw);
  const s = raw.toLowerCase();
  if (s === "clear") log.textContent = "";
  else { const c = CMD.find(([r]) => r.test(s)); if (c) c[1](s.match(c[0]), raw); else print([`${raw.split(" ")[0]}: command not found. `, "r"], "Try ", ["help", "g"], "."); }
  log.scrollTop = log.scrollHeight;
};
$("prompt").addEventListener("submit", e => { e.preventDefault(); run($("cmd").value); $("cmd").value = ""; });
$("cmd").addEventListener("keydown", e => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); back = Math.max(0, Math.min(past.length, back + (e.key === "ArrowUp" ? -1 : 1))); e.target.value = past[back] ?? ""; } });
$("shell").addEventListener("click", e => { if (!e.target.closest("a") && !getSelection().toString()) $("cmd").focus({ preventScroll: true }); });
["kubectl get pods -n trainings", "terraform plan", "git blame", "sudo make me an SRE", "dig checkout.internal", "help"].forEach(c => { const b = document.createElement("button"); b.type = "button"; b.textContent = c; b.addEventListener("click", () => run(c)); $("cmds").append(b); });
run("kubectl get pods -n trainings");

// ---- Contact details come from config.js
const c = window.CNIT || {};
const row = (label, value, href) => {
  const d = document.createElement("div"), t = document.createElement("dt"), v = document.createElement("dd");
  t.textContent = label;
  if (!value) { v.textContent = "To be added"; v.className = "todo"; }
  else if (href) { const a = document.createElement("a"); a.href = href; a.textContent = value; v.append(a); }
  else v.textContent = value;
  d.append(t, v); $("details").append(d);
};
const phones = [].concat(c.phone || []), any = c.email || phones.length;
row("Email", c.email, "mailto:" + c.email);
if (phones.length) phones.forEach((n, i) => row(i ? "Or call" : "Phone", n, "tel:" + n.replace(/[^+\d]/g, ""))); else row("Phone", "");
if (c.whatsapp || !any) row("WhatsApp", c.whatsapp, "https://wa.me/" + String(c.whatsapp).replace(/\D/g, ""));
if (c.location || !any) row("Location", c.location);
if (c.fullName) document.querySelector("footer b").textContent = `${c.fullName} (CNIT)`;
if (c.tagline) document.querySelector("footer span").textContent = c.tagline;
if (c.logo) { const i = new Image(); i.src = c.logo; i.alt = ""; i.onload = () => { document.querySelector(".logo svg").replaceWith(i); }; }
if (c.program) {
  const b = $("program"), ul = b.querySelector("ul");
  b.querySelector("h3").textContent = c.program.name; b.querySelector("p").textContent = c.program.about;
  c.program.highlights.forEach(([n, t]) => { const li = document.createElement("li"), s = document.createElement("strong"); s.textContent = n; li.append(s, " " + t); ul.append(li); });
  b.hidden = false;
}
$("enquiry").addEventListener("submit", e => {
  e.preventDefault();
  const f = new FormData(e.target), status = $("status");
  if (!c.email) { status.textContent = "This form can't send yet because our email address hasn't been added."; return; }
  const body = `Name: ${f.get("name")}\nReply to: ${f.get("reply")}\n\n${f.get("message")}`;
  location.href = `mailto:${c.email}?subject=${encodeURIComponent(f.get("topic"))}&body=${encodeURIComponent(body)}`;
  status.textContent = `Your email app should open with the message ready to send. If it doesn't, write to ${c.email}.`;
});
