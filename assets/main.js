{
  const stages = ["Plan", "Code", "Build", "Test", "Release", "Deploy", "Operate", "Monitor"];
  // from: first stage; lanes: the lane the line sits in at each stage it passes through
  const lines = [
    { id: "devops", name: "DevOps", from: 1, lanes: [3, 2, 2, 3, 3, 3, 2], text: "DevOps runs from code to monitor: the pipeline, the infrastructure and the running service." },
    { id: "devsecops", name: "DevSecOps", from: 0, lanes: [2, 2, 1, 0, 0, 0, 0, 0], text: "DevSecOps covers every stage, from threat modelling at plan to runtime detection at monitor." },
    { id: "sre", name: "SRE", from: 4, lanes: [2, 2, 2, 1], text: "SRE joins at release and owns reliability from there: safe rollouts, incidents and SLOs." },
    { id: "platform", name: "Platform engineering", from: 0, lanes: [0, 0, 0, 1, 1, 1, 1], text: "Platform engineering runs from plan to operate: the paved road other teams build and ship on." },
    { id: "mlops", name: "MLOps", from: 1, lanes: [5, 4, 4, 5, 5, 5, 4], text: "MLOps follows a model from training code to serving, drift monitoring and retraining." },
    { id: "llmops", name: "LLMOps", from: 1, lanes: [6, 5, 5, 6, 6, 6, 5], text: "LLMOps takes LLM applications from prompt and retrieval code through evaluation to tracing and cost control." },
    { id: "aiops", name: "AIOps", from: 5, lanes: [4, 4, 3], text: "AIOps works on live systems, from deploy to monitor: fewer alerts and faster root causes." }
  ];
  const map = document.getElementById("map"), keys = document.getElementById("keys"), cap = document.getElementById("cap");
  const intro = cap.textContent;
  let picked = null, drawnAt = 0;

  const draw = () => {
    const w = map.clientWidth;
    if (!w) return;
    drawnAt = w;
    const tall = w < 600;            // phones: lifecycle runs top to bottom
    const snug = w < 900;            // tablets: leave room for the last stage name
    const lane = tall ? Math.min(56, (w - 112) / 6) : Math.max(46, Math.min(52, w / 21));
    const step = tall ? 62 : (w - (snug ? 76 : 32)) / 7;
    const h = tall ? step * 7 + 40 : lane * 6 + 96;
    const at = (s, l) => tall ? [96 + l * lane, 20 + s * step] : [16 + s * step, 76 + l * lane];
    const fs = Math.max(14, Math.min(18, w / 66));
    let out = "";
    stages.forEach((s, i) => {
      const [x, y] = at(i, 0), [x2, y2] = at(i, 6);
      out += `<path d="M${x} ${y}L${x2} ${y2}" stroke="#5b7bf5" stroke-width="2"/>`;
      out += tall ? `<text x="0" y="${y + 6}" font-size="17" font-weight="650">${s}</text>`
        : `<text x="${i === 7 && !snug ? x + 12 : x - 10}" y="18" text-anchor="${i === 7 && !snug ? "end" : "start"}" font-size="${fs + (snug ? 2 : 3)}" font-weight="700">${s}</text>`;
    });
    for (const l of lines) {
      const p = l.lanes.map((n, i) => at(l.from + i, n));
      let d = `M${p[0]}`;
      for (let i = 1; i < p.length; i++) {
        const [a, b] = p[i - 1], [x, y] = p[i];
        const bend = Math.min(Math.abs(tall ? x - a : y - b) / 2, step * .36), mid = tall ? (b + y) / 2 : (a + x) / 2;
        if (bend) d += tall ? `L${a} ${mid - bend}L${x} ${mid + bend}` : `L${mid - bend} ${b}L${mid + bend} ${y}`;
        d += `L${x} ${y}`;
      }
      const c = `var(--${l.id})`, r = tall ? 8 : 9;
      out += `<g data-id="${l.id}"><path d="${d}" fill="none" stroke="#1240e0" stroke-width="15" stroke-linejoin="round"/>`
        + `<path d="${d}" fill="none" stroke="${c}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>`
        + p.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#1240e0" stroke="${c}" stroke-width="5"/>`).join("")
        + (tall ? "" : `<text ${l.from === 1 ? `text-anchor="end" x="${p[0][0] - 18}" y="${p[0][1] + 5}"` : `x="${p[0][0] - 10}" y="${p[0][1] - 17}"`} font-size="${fs}" font-weight="650" stroke="#1240e0" stroke-width="6" paint-order="stroke">${l.name}</text>`)
        + `</g>`;
    }
    map.innerHTML = `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${out}</svg>`;
    mark();
  };
  const mark = () => {
    map.querySelectorAll("g").forEach(g => { g.style.opacity = !picked || g.dataset.id === picked ? 1 : .2; });
    keys.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.id === picked));
  };
  keys.innerHTML = lines.map(l => `<button type="button" data-id="${l.id}" aria-pressed="false" style="--c:var(--${l.id})">${l.name}</button>`).join("");
  keys.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    picked = picked === b.dataset.id ? null : b.dataset.id;
    const l = lines.find(l => l.id === picked);
    cap.textContent = l ? l.text + " " : intro;
    if (l) {
      const a = document.createElement("a");
      a.href = "#" + l.id;
      a.textContent = "See what it covers";
      cap.append(a);
    }
    mark();
  });
  const ro = new ResizeObserver(() => { if (map.clientWidth !== drawnAt) draw(); });
  ro.observe(map);
  draw();

  // Links to a training open its syllabus
  const openTrack = id => { const d = document.getElementById(id); if (d?.matches("details")) d.open = true; };
  openTrack(location.hash.slice(1));
  document.addEventListener("click", e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    openTrack(a.hash.slice(1));
    if (a.dataset.topic) document.getElementById("f-topic").value = a.dataset.topic;
  });

  // Contact details come from config.js
  const c = window.CNIT || {}, box = document.getElementById("details");
  const row = (label, value, href) => {
    const d = document.createElement("div"), t = document.createElement("dt"), v = document.createElement("dd");
    t.textContent = label;
    if (!value) { v.textContent = "To be added"; v.className = "todo"; }
    else if (href) { const a = document.createElement("a"); a.href = href; a.textContent = value; v.append(a); }
    else v.textContent = value;
    d.append(t, v); box.append(d);
  };
  row("Email", c.email, "mailto:" + c.email);
  row("Phone", c.phone, "tel:" + String(c.phone).replace(/[^+\d]/g, ""));
  row("WhatsApp", c.whatsapp, "https://wa.me/" + String(c.whatsapp).replace(/\D/g, ""));
  row("Location", c.location);

  document.getElementById("enquiry").addEventListener("submit", e => {
    e.preventDefault();
    const f = new FormData(e.target), status = document.getElementById("status");
    if (!c.email) { status.textContent = "This form can't send yet because our email address hasn't been added."; return; }
    const body = `Name: ${f.get("name")}\nReply to: ${f.get("reply")}\n\n${f.get("message")}`;
    location.href = `mailto:${c.email}?subject=${encodeURIComponent(f.get("topic"))}&body=${encodeURIComponent(body)}`;
    status.textContent = `Your email app should open with the message ready to send. If it doesn't, write to ${c.email}.`;
  });
}
