const $ = id => document.getElementById(id);
const ride = $("ride"), hero = $("hero"), caps = [...document.querySelectorAll(".cap")], dots = [...$("pipe").children];
const LAST = 7, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let world = null, step = -1, resolved = false, auto = 0;

// ---- The ride: page scroll drives the 3D scene
// Measured from the stage, not innerHeight, which changes as phone browsers show and hide their address bar
const span = () => ride.offsetHeight - ride.firstElementChild.offsetHeight;
const isShort = () => ride.classList.contains("short");
const place = () => isShort() ? 0 : Math.min(LAST + .3, Math.max(0, (scrollY - ride.offsetTop) / span() * (LAST + .3)));
const yOf = v => ride.offsetTop + v / (LAST + .3) * span();
const sync = () => world?.go(Math.min(LAST, place()));
let lastY = scrollY, touching = false, idle = 0;
addEventListener("scroll", () => {
  sync();
  const d = scrollY - lastY;
  if (Math.abs(d) > 6) { lastY = scrollY; leave(d < 0); }
  settle();
}, { passive: true });
// While going up inside the ride, the skip link becomes the quick way back to the start
const leave = up => { const a = $("leave"); a.textContent = up ? "Back to start" : "Skip the ride"; a.hash = up ? "top" : "find"; };
// Once the ride is behind the visitor it folds to one screen, so scrolling up leads straight to the start of the page.
// It waits until scrolling has stopped, and moves the page by the same amount so nothing appears to shift.
const settle = () => { clearTimeout(idle); idle = setTimeout(fold, 180); };
const fold = () => {
  if (touching || auto || isShort() || document.documentElement.classList.contains("no3d") || ride.getBoundingClientRect().bottom > 0) return;
  const y = scrollY, h = ride.offsetHeight;
  ride.classList.add("short");
  scrollTo({ top: y - (h - ride.offsetHeight), behavior: "instant" });
  lastY = scrollY; world?.jump(0);
};
const unfold = () => ride.classList.remove("short");
addEventListener("touchstart", () => { touching = true; }, { passive: true });
for (const e of ["touchend", "touchcancel"]) addEventListener(e, () => { touching = false; settle(); }, { passive: true });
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
$("push").addEventListener("click", () => { unfold(); glide(yOf(1), 3800); });
dots.forEach((d, i) => d.firstChild.addEventListener("click", () => { unfold(); glide(yOf(i), 1400); }));
$("leave").addEventListener("click", e => { if (e.currentTarget.hash === "#top") { e.preventDefault(); glide(0, 900); } });
$("rollback").addEventListener("click", () => world?.fix());
$("chaos").addEventListener("click", () => { world?.killOne(); toast("Pod killed. Kubernetes is replacing it."); });

(async () => {
  try {
    await Promise.race([document.fonts.load("750 40px Archivo"), new Promise(r => setTimeout(r, 2500))]);
    const { start } = await import("./world.js");
    world = start($("world"), { progress: show, fixed, killed: () => toast("Pod killed. Kubernetes is replacing it.") });
    world.jump(Math.min(LAST, place()));
    settle();
  } catch (e) { console.warn("3D scene unavailable:", e); document.documentElement.classList.add("no3d"); }
})();

// ---- WhatsApp links: every [data-wa] element opens a chat with its text filled in
const c = window.CNIT || {}, wa = String(c.whatsapp || "").replace(/\D/g, "");
const chat = text => wa ? `https://wa.me/${wa}?text=${encodeURIComponent(text)}` : "#contact";
const setChat = (a, text) => { a.href = chat(text); if (wa) { a.target = "_blank"; a.rel = "noopener"; } };
document.querySelectorAll("[data-wa]").forEach(a => setChat(a, a.dataset.wa));
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
const waBtn = (label, text) => { const a = el("a", label, "btn wa"); setChat(a, text); return a; };

// ---- Links to a training or solution open it
const openItem = id => { const d = id && $(id); if (d?.matches?.("details")) d.open = true; };
document.addEventListener("click", e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  openItem(a.hash.slice(1));
  if (a.dataset.topic) $("f-topic").value = a.dataset.topic;
});
openItem(location.hash.slice(1));
document.querySelectorAll(".track").forEach(d => d.addEventListener("toggle", () => { if (d.open) document.querySelectorAll(".track[open]").forEach(o => { if (o !== d) o.open = false; }); }));

// ---- Search
const index = [...document.querySelectorAll(".track, .sol")].map(d => ({ id: d.id, name: d.querySelector(".name, h4").textContent, about: d.querySelector(".what, .pain").textContent, kind: d.matches(".track") ? "Training" : "For companies", text: (d.textContent + " " + (d.dataset.k || "")).toLowerCase() }));
index.push({ id: "placement", name: "Placement support", about: "Profile, interviews, applications and offers.", kind: "For learners", text: "placement support job jobs interview resume cv career salary offer hiring" }, { id: "project", name: "Project support", about: "Help with live work you already own.", kind: "For engineers", text: "project support job stuck error urgent freelance help troubleshooting" });
$("q").addEventListener("input", e => {
  const words = e.target.value.toLowerCase().split(/\s+/).filter(w => w.length > 1), hits = $("hits");
  hits.replaceChildren();
  if (!words.length) return;
  const found = index.filter(x => words.every(w => x.text.includes(w))).sort((x, y) => words.some(w => y.name.toLowerCase().includes(w)) - words.some(w => x.name.toLowerCase().includes(w)));
  for (const x of found.slice(0, 7)) { const a = el("a"); a.href = "#" + x.id; a.append(el("b", x.name), el("i", x.kind), el("span", x.about)); hits.append(a); }
  if (!found.length) hits.append(el("p", "Nothing listed under that, but we may still help."), waBtn("Ask on WhatsApp", `Hi, do you help with ${e.target.value.trim()}?`));
});

// ---- Training chooser
const NAMES = { devops: "DevOps", devsecops: "DevSecOps", sre: "SRE", platform: "Platform engineering", mlops: "MLOps", llmops: "LLMOps", aiops: "AIOps" };
const WHY = {
  devops: "It covers Linux, pipelines, containers and cloud, which every other track builds on.", devsecops: "It adds security to the pipelines you can already build.", sre: "It turns running systems into a skill: targets, telemetry and incidents.",
  platform: "It moves you from running infrastructure to building a product for developers.", mlops: "It takes models from notebooks to dependable production.", llmops: "It covers what LLM applications need after the demo: evaluation, cost and safety.", aiops: "It applies AI to the alerts and logs you already handle."
};
const choose = () => {
  const f = new FormData($("quiz")), from = f.get("from"), like = f.get("like");
  const ai = { new: "aiops", it: "aiops", dev: "llmops", ops: "aiops", data: "llmops" }[from], goal = like === "ai" ? ai : like;
  let steps = from === "data" ? ["mlops", goal === "devops" ? "llmops" : goal] : from === "ops" ? (goal === "devops" ? ["platform", "sre"] : goal === "aiops" ? ["aiops", "mlops"] : [goal, goal === "sre" ? "aiops" : "sre"]) : ["devops", goal === "devops" ? (from === "dev" ? "platform" : "sre") : goal];
  const ol = el("ol");
  steps.forEach((id, i) => {
    const li = el("li"), img = new Image(), d = el("div"), a = el("a", "See details");
    img.src = `assets/img/${id}.webp`; img.alt = ""; img.width = 800; img.height = 541; a.href = "#" + id;
    d.append(el("b", i ? "Then" : "Start with"), el("h3", NAMES[id]), el("p", WHY[id]), a); li.append(img, d); ol.append(li);
  });
  const who = $("quiz").querySelector("[name=from]:checked + span").textContent;
  $("path").replaceChildren(ol, waBtn("Talk this through on WhatsApp", `Hi, I used the chooser on your site. I'm currently: ${who}. It suggested ${NAMES[steps[0]]}, then ${NAMES[steps[1]]}. Please guide me on how to start.`));
};
$("quiz").addEventListener("change", choose); $("quiz").addEventListener("submit", e => e.preventDefault()); choose();

// ---- Company check
const audit = () => {
  const on = [...$("checks").querySelectorAll(":checked")], box = $("result");
  if (!on.length) { box.replaceChildren(el("h3", "Nothing ticked yet"), el("p", "If none of these fit, tell us the problem in your own words."), waBtn("Describe your problem", "Hi, our company needs help with: ")); return; }
  const ul = el("ul");
  on.forEach(i => { const li = el("li"), a = el("a", i.value), d = [...document.querySelectorAll(".sol")].find(d => d.querySelector("h4").textContent === i.value); a.href = "#" + d.id; li.append(a); ul.append(li); });
  box.replaceChildren(el("h3", on.length === 1 ? "Start here" : `${on.length} areas to look at`), ul, waBtn("Send this list on WhatsApp", "Hi, this is what our team is dealing with:\n" + on.map(i => "- " + i.nextElementSibling.textContent).join("\n") + "\nCan we talk about where to start?"));
};
$("checks").addEventListener("change", audit); audit();

// ---- Phone quick links appear once the ride is over and hide at the form
const dock = new IntersectionObserver(es => { es.forEach(e => { dock[e.target.id] = e.isIntersecting; }); $("dock").classList.toggle("on", !dock.ride && !dock.contact); });
dock.observe(ride); dock.observe($("contact"));

// ---- Terminal. Output is built from [text, class, href] parts
const TR = [["devops", "DevOps"], ["devsecops", "DevSecOps"], ["sre", "SRE"], ["platform", "Platform engineering"], ["mlops", "MLOps"], ["llmops", "LLMOps"], ["aiops", "AIOps"]];
const SV = [...document.querySelectorAll(".sol h4")].map(h => h.textContent);
const log = $("log"), past = []; let back = 0;
const print = (...parts) => { for (const p of parts) { const [t, c, h] = Array.isArray(p) ? p : [p]; const n = document.createElement(h ? "a" : c === "g" ? "b" : "span"); if (h) n.href = h; else if (c) n.className = c; n.textContent = t; log.append(n); } log.append("\n"); };
const CMD = [
  [/^(help|man|\?|cnit( --?help)?)$/, () => { print("Things you can run here:"); [["kubectl get pods -n trainings", "list the trainings"], ["kubectl describe pod sre", "open one syllabus"], ["terraform plan", "see what we do for companies"], ["cnit enquire", "talk to us"], ["git push", "ride the pipeline again"], ["clear", "start over"]].forEach(([a, b]) => print([a, "g"], "  " + b)); print("There are a few you already know by heart, too."); }],
  [/^(kubectl|k) get (po|pods?|all)\b/, () => { print("NAME         READY  STATUS"); TR.forEach(([id]) => print([id.padEnd(13), "", "#" + id], "1/1    ", ["Running", "g"])); }],
  [/^(kubectl|k) (describe|logs)( (po|pod))?[ /]+(\w+)/, m => { const t = TR.find(t => m[5] === t[0]); if (!t) return print([`Error from server (NotFound): pods "${m[5]}" not found`, "r"]); document.querySelectorAll(`#${t[0]} dl:not(.fit) dt`).forEach(d => print("- " + d.textContent)); print(["Open the " + t[1] + " syllabus", "", "#" + t[0]]); }],
  [/^(kubectl|k) delete\b/, () => print(["pod deleted", "y"], "\n...and it's back. ReplicaSets don't give up easily.")],
  [/^(terraform|tofu) (plan|apply)/, m => { SV.forEach(s => print(["  + ", "g"], s)); print(`\nPlan: ${SV.length} to add, 0 to change, `, ["0 to destroy", "g"], "."); print(["Tell us which one you need", "", "#contact"]); }],
  [/^(terraform|tofu) destroy/, () => print(["Error: ", "r"], "not on a Friday. Not on any day, without a second reviewer.")],
  [/^cnit (enquire|hire|contact)|^(contact|hire)$/, () => print(["Open the enquiry form", "", "#contact"])],
  [/^git push.*(-f|--force)/, () => print(["! [rejected] ", "r"], "main is protected. You'll thank us later.")],
  [/^git push/, () => { print("Everything up-to-date. Running the pipeline..."); setTimeout(() => glide(ride.offsetTop, 900, () => { unfold(); glide(yOf(1), 3800); }), 600); }],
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
const row = (label, value, href) => {
  const d = document.createElement("div"), t = document.createElement("dt"), v = document.createElement("dd");
  t.textContent = label;
  if (!value) { v.textContent = "To be added"; v.className = "todo"; }
  else if (href) { const a = document.createElement("a"); a.href = href; a.textContent = value; v.append(a); }
  else v.textContent = value;
  d.append(t, v); $("details").append(d);
};
row("WhatsApp", wa && "Chat with us", chat("Hi, I'm on your website and have a question."));
if (c.location) row("Location", c.location);
const FIRST = { "a learner": "Help me choose a training", "a working engineer": "Project support", "from a company": "Engineering services" };
document.querySelectorAll("[name=who]").forEach(r => r.addEventListener("change", () => { $("f-topic").value = FIRST[r.value]; }));
$("f-topic").value = FIRST["a learner"];
$("enquiry").addEventListener("submit", e => {
  e.preventDefault();
  const f = new FormData(e.target), status = $("status");
  if (!wa) { status.textContent = "This form can't send yet because our WhatsApp number hasn't been added."; return; }
  const text = `Hi, I'm ${f.get("name")}, ${f.get("who")}. I'd like to talk about: ${f.get("topic")}.\n\n${f.get("message")}`.trim();
  const a = document.createElement("a");
  a.href = chat(text); a.target = "_blank"; a.rel = "noopener"; a.textContent = "Open WhatsApp";
  status.replaceChildren("Press send in WhatsApp to finish. Nothing opened? ", a);
  a.click();
});
