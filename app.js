// ===================================================================
// 聽力小卡：聽句子 → 說一次 → 一題一題回答 → 公布答案（圖片）
// ===================================================================
let cur = null;       // 現在這張卡
let qi = 0;           // 第幾題
let stars = 0;        // 這張答對幾題
let busyGen = 0;      // 換畫面時遞增，舊的聲音 callback 就作廢

// ---------- 聲音：姨姨的錄音，沒有就用平板內建語音 ----------
let curAudio = null;
function stopVoice() {
  if (curAudio) { curAudio.onended = null; curAudio.pause(); curAudio = null; }
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}
function say(text, cb) {
  stopVoice();
  const gen = busyGen;
  let done = false;
  const end = () => { if (done) return; done = true; if (gen === busyGen && cb) cb(); };
  const h = ttsHash(text);
  if (typeof VOICES !== "undefined" && VOICES.has(h)) {
    const a = new Audio(`audio/${h}.mp3`);
    curAudio = a;
    a.onended = end;
    a.onerror = () => setTimeout(end, 300);
    a.play().catch(() => sayDevice(text, end));
    return;
  }
  sayDevice(text, end);
}
function sayDevice(text, end) {
  if (!("speechSynthesis" in window)) { setTimeout(end, 600 + text.length * 180); return; }
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "zh-TW"; u.rate = 0.9;
  const v = speechSynthesis.getVoices().find(v => /zh[-_]TW/i.test(v.lang)) || speechSynthesis.getVoices().find(v => /^zh/i.test(v.lang));
  if (v) u.voice = v;
  u.onend = end; u.onerror = end;
  speechSynthesis.speak(u);
  setTimeout(end, 2500 + text.length * 400);    // 有些平板不會回報念完
}
function sayAll(list, cb, gap = 250) {
  const go = i => i >= list.length ? (cb && cb()) : say(list[i], () => setTimeout(() => go(i + 1), gap));
  go(0);
}

// ---------- 音效 ----------
let actx = null;
function tone(freq, dur = 0.12, type = "sine", vol = 0.18, delay = 0, slide = 0) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    if (!actx) actx = new AC();
    if (actx.state === "suspended") actx.resume();
    const t = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.03);
  } catch (e) {}
}
const sfx = {
  tap: () => tone(660, 0.07, "triangle", 0.12),
  tick: n => tone(520 + n * 22, 0.06, "triangle", 0.13),
  pop: () => tone(300, 0.18, "sine", 0.22, 0, 3),
  reveal: () => { tone(392, 0.12, "square", 0.07); tone(523, 0.12, "square", 0.07, 0.1); tone(659, 0.12, "square", 0.07, 0.2); tone(1047, 0.4, "triangle", 0.12, 0.32); },
  good: () => { tone(784, 0.1, "sine", 0.2); tone(1046.5, 0.22, "sine", 0.2, 0.13); },
  soft: () => { tone(440, 0.15, "triangle", 0.12); tone(392, 0.25, "triangle", 0.12, 0.15); },
  fanfare: () => [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.38], [784, 0.56], [1047, 0.7]]
    .forEach(([f, d], i) => tone(f, i === 5 ? 0.6 : 0.16, "square", 0.08, d)),
};

// ---------- 煙火 ----------
function burst(el, items = ["⭐", "✨", "🎉", "🌟", "💛", "🎈"], count = 22) {
  const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
  const x = r.left + r.width / 2, y = r.top + r.height / 2, fx = document.getElementById("fx");
  for (let i = 0; i < count; i++) {
    const p = document.createElement("span");
    const ang = Math.PI * 2 * i / count + Math.random() * 0.5, dist = 90 + Math.random() * 160;
    p.className = "particle";
    p.textContent = items[Math.floor(Math.random() * items.length)];
    p.style.left = x + "px"; p.style.top = y + "px";
    p.style.setProperty("--dx", Math.cos(ang) * dist + "px");
    p.style.setProperty("--dy", Math.sin(ang) * dist - 40 + "px");
    p.style.setProperty("--rot", (Math.random() * 720 - 360) + "deg");
    fx.appendChild(p);
    setTimeout(() => p.remove(), 1300);
  }
}

// ---------- 圖片 ----------
function shade(hex) { return hex === "#ffffff" ? "#94a3b8" : "rgba(0,0,0,0.35)"; }
function carSvg(color, sport) {
  const s = shade(color);
  const body = sport
    ? "M10 66 Q12 54 30 52 L70 48 Q90 32 110 31 L135 32 Q150 34 165 48 L185 52 Q194 55 194 66 L194 72 Q194 76 190 76 L14 76 Q10 76 10 72 Z"
    : "M14 62 Q14 48 30 46 L56 44 L75 24 Q80 20 90 20 L135 20 Q145 20 152 28 L168 44 L182 47 Q192 50 192 62 L192 72 Q192 76 188 76 L18 76 Q14 76 14 72 Z";
  const win = sport
    ? `<path d="M80 48 Q94 37 110 36 L120 36 L120 48 Z"/><path d="M126 36 Q146 38 157 48 L126 48 Z"/>`
    : `<path d="M63 44 L80 27 Q83 25 89 25 L108 25 L108 44 Z"/><path d="M114 25 L134 25 Q141 25 146 31 L159 44 L114 44 Z"/>`;
  const wy = sport ? 76 : 76, w1 = sport ? 46 : 50, w2 = sport ? 158 : 156;
  return `<svg class="vsvg" viewBox="0 0 204 96" aria-hidden="true">
    <ellipse cx="102" cy="90" rx="92" ry="5" fill="rgba(0,0,0,0.12)"/>
    <path d="${body}" fill="${color}" stroke="${s}" stroke-width="3" stroke-linejoin="round"/>
    <g fill="#bfe3ff" stroke="${s}" stroke-width="2">${win}</g>
    <ellipse cx="19" cy="${sport ? 60 : 56}" rx="5" ry="3.5" fill="#fde047" stroke="${s}" stroke-width="1.5"/>
    <rect x="186" y="${sport ? 58 : 54}" width="6" height="6" rx="2" fill="#f87171"/>
    ${[w1, w2].map(x => `<circle cx="${x}" cy="${wy}" r="15" fill="#1f2937"/><circle cx="${x}" cy="${wy}" r="6" fill="#d1d5db"/>`).join("")}
  </svg>`;
}
function busSvg(color) {
  const s = shade(color);
  return `<svg class="vsvg" viewBox="0 0 204 96" aria-hidden="true">
    <ellipse cx="102" cy="90" rx="94" ry="5" fill="rgba(0,0,0,0.12)"/>
    <path d="M10 70 L10 26 Q10 14 24 14 L188 14 Q196 14 196 22 L196 70 Q196 76 190 76 L16 76 Q10 76 10 70 Z" fill="${color}" stroke="${s}" stroke-width="3"/>
    <path d="M10 46 L18 24 Q20 20 26 20 L34 20 L34 46 Z" fill="#bfe3ff" stroke="${s}" stroke-width="2"/>
    ${[42, 76, 110, 144].map(x => `<rect x="${x}" y="22" width="28" height="22" rx="4" fill="#bfe3ff" stroke="${s}" stroke-width="2"/>`).join("")}
    <rect x="10" y="52" width="186" height="5" fill="rgba(0,0,0,0.25)"/>
    <ellipse cx="15" cy="64" rx="4" ry="3.5" fill="#fde047"/>
    ${[44, 160].map(x => `<circle cx="${x}" cy="76" r="14" fill="#1f2937"/><circle cx="${x}" cy="76" r="5.5" fill="#d1d5db"/>`).join("")}
  </svg>`;
}
function truckSvg(color) {
  const s = shade(color);
  return `<svg class="vsvg" viewBox="0 0 204 96" aria-hidden="true">
    <ellipse cx="102" cy="90" rx="94" ry="5" fill="rgba(0,0,0,0.12)"/>
    <path d="M10 72 L10 46 Q10 38 16 34 L30 22 Q34 18 40 18 L62 18 L62 76 L14 76 Q10 76 10 72 Z" fill="${color}" stroke="${s}" stroke-width="3"/>
    <path d="M18 44 L32 28 Q34 26 38 26 L54 26 L54 44 Z" fill="#bfe3ff" stroke="${s}" stroke-width="2"/>
    <rect x="66" y="10" width="128" height="62" rx="6" fill="${color}" stroke="${s}" stroke-width="3"/>
    <rect x="66" y="10" width="128" height="62" rx="6" fill="rgba(255,255,255,0.18)"/>
    <ellipse cx="15" cy="62" rx="4" ry="3.5" fill="#fde047"/>
    ${[36, 120, 166].map(x => `<circle cx="${x}" cy="76" r="14" fill="#1f2937"/><circle cx="${x}" cy="76" r="5.5" fill="#d1d5db"/>`).join("")}
  </svg>`;
}
function blobSvg(color) {
  return `<svg class="blob" viewBox="0 0 120 120" aria-hidden="true">
    <path d="M60 8 C78 8 84 22 98 26 C114 31 116 50 108 62 C100 74 112 88 100 100 C88 112 72 104 60 110 C46 116 30 112 22 100 C14 88 4 80 10 64 C16 50 6 36 18 24 C30 12 44 8 60 8 Z"
      fill="${color}" stroke="${shade(color)}" stroke-width="4"/>
    <ellipse cx="44" cy="40" rx="14" ry="9" fill="rgba(255,255,255,0.45)" transform="rotate(-25 44 40)"/>
  </svg>`;
}
function roundTableSvg() {
  return `<svg class="blob" viewBox="0 0 120 120" aria-hidden="true">
    <ellipse cx="60" cy="98" rx="40" ry="8" fill="rgba(0,0,0,0.12)"/>
    <rect x="54" y="62" width="12" height="36" fill="#a16207"/>
    <ellipse cx="60" cy="56" rx="52" ry="22" fill="#d97706" stroke="#92400e" stroke-width="4"/>
    <ellipse cx="60" cy="52" rx="40" ry="14" fill="rgba(255,255,255,0.2)"/>
  </svg>`;
}
function eraserSvg() {
  return `<svg class="blob" viewBox="0 0 120 120" aria-hidden="true">
    <g transform="rotate(-18 60 60)">
      <rect x="18" y="38" width="84" height="44" rx="8" fill="#ffffff" stroke="#94a3b8" stroke-width="4"/>
      <rect x="62" y="38" width="40" height="44" rx="0" fill="#60a5fa" stroke="#94a3b8" stroke-width="4"/>
    </g>
  </svg>`;
}
function vehicle(it) {
  if (it.car) return carSvg(it.car, it.sport);
  if (it.bus) return busSvg(it.bus);
  if (it.truck) return truckSvg(it.truck);
  return `<span class="pe">${it.e}</span>`;
}
function labeled(it, extra = "") {
  return `<div class="pi ${extra}">${vehicle(it)}${it.label ? `<span class="plabel">${it.label}</span>` : ""}</div>`;
}
function renderPic(list) {
  return list.map(it => {
    if (typeof it === "string") return `<span class="pe">${it}</span>`;
    if (it.sw) return `<div class="pi">${blobSvg(it.sw)}</div>`;
    if (it.round) return `<div class="pi">${roundTableSvg()}</div>`;
    if (it.eraser) return `<div class="pi">${eraserSvg()}</div>`;
    if (it.txt) return `<span class="ptxt">${it.txt}</span>`;
    if (it.n) return `<span class="pn">${Array(it.n).fill(`<span class="pe">${it.e}</span>`).join("")}</span>`;
    if (it.line) return `<div class="lineup">${it.flag ? `<span class="pe flag">${it.flag}</span>` : ""}${
      it.line.map((m, i) => `<div class="slot${i === it.hi ? " hi" : " dim"}${i === it.mark ? " mark" : ""}"><span class="badge">${i + 1}</span>${labeled(m)}</div>`).join("")}</div>`;
    if (it.stack) return `<div class="stack">${it.stack.map((b, i) =>
      `<div class="block${i === it.hi ? " hi" : " dim"}" style="--c:${b.c}"><span>${["上", "中", "下"][i]}</span></div>`).join("")}</div>`;
    if (it.slots) return `<div class="park">${it.slots.map((m, i) =>
      `<div class="pslot${i === it.hi ? " hi" : " dim"}"><span class="side">${["左", "中", "右"][i]}</span>${labeled(m)}</div>`).join("")}</div>`;
    if (it.steps) return `<div class="steps">${it.steps.map((m, i) =>
      `${i ? `<span class="arrow">➜</span>` : ""}<div class="slot${i === it.hi ? " hi" : " dim"}"><span class="badge">${i + 1}</span>${labeled(m)}</div>`).join("")}</div>`;
    if (it.car || it.bus || it.truck) return labeled(it);
    return "";
  }).join("");
}

// ---------- 畫面 ----------
function show(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === id));
  window.scrollTo(0, 0);
}
function stage(id) {
  document.querySelectorAll(".stage").forEach(s => s.classList.toggle("on", s.id === id));
}
function doneMap() { try { return JSON.parse(localStorage.getItem("listenDone") || "{}"); } catch (e) { return {}; } }
function saveDone(id, got, total) {
  try { const d = doneMap(); d[id] = Math.max(d[id] || 0, got); d["n" + id] = total; localStorage.setItem("listenDone", JSON.stringify(d)); } catch (e) {}
}

function renderHome() {
  const d = doneMap();
  document.getElementById("levels").innerHTML = [1, 2, 3].map(lv => `
    <h2 class="lv lv${lv}">${LEVELS[lv]}</h2>
    <div class="grid">${CARDS.filter(c => c.lv === lv).map(c => `
      <button class="card lv${lv}${c.id in d ? " done" : ""}" id="card${c.id}" onclick="sfx.tap(); openCard(${c.id})">
        <span class="cicon">${c.icon}</span>
        <span class="cnum">卡片 ${String(c.id).padStart(2, "0")}</span>
        <span class="ctag">${c.tag}</span>
        ${c.id in d ? `<span class="cdone">${"⭐".repeat(d[c.id])}${"☆".repeat(Math.max(0, (d["n" + c.id] || c.qs.length) - d[c.id]))}</span>` : ""}
      </button>`).join("")}</div>`).join("");
}
function goHome() { busyGen++; stopVoice(); spinning = false; renderHome(); show("home"); }

let spinning = false;
function randomCard() {
  if (spinning) return;
  spinning = true;
  const pick = CARDS[Math.floor(Math.random() * CARDS.length)].id;
  const steps = 18 + Math.floor(Math.random() * 6);
  let n = 0, last = 0;
  const hop = () => {
    if (!spinning) return;
    n++;
    document.querySelectorAll(".card.spin").forEach(e => e.classList.remove("spin"));
    let id;
    if (n >= steps) id = pick;
    else do { id = CARDS[Math.floor(Math.random() * CARDS.length)].id; } while (id === last);
    last = id;
    const el = document.getElementById("card" + id);
    el.classList.add("spin");
    el.scrollIntoView({ block: "nearest", behavior: "auto" });
    sfx.tick(n);
    if (n < steps) { setTimeout(hop, 60 + Math.pow(n / steps, 2.3) * 380); return; }
    el.classList.add("won");
    sfx.fanfare(); burst(el);
    setTimeout(() => { el.classList.remove("spin", "won"); spinning = false; openCard(pick); }, 1300);
  };
  hop();
}

function openCard(id) {
  busyGen++; stopVoice();
  if (document.getElementById("home").classList.contains("active")) try { history.pushState({ card: id }, ""); } catch (e) {}
  cur = CARDS.find(c => c.id === id);
  qi = 0; stars = 0;
  document.getElementById("cardName").textContent = `卡片 ${String(cur.id).padStart(2, "0")} ${cur.icon} ${"★".repeat(cur.lv)}${"☆".repeat(3 - cur.lv)}`;
  updateScore();
  show("play"); stage("stListen");
  document.getElementById("heardBtn").classList.remove("ready");
  setTimeout(() => say("仔細聽好", () => setTimeout(playSentence, 300)), 350);
}
function updateScore() { document.getElementById("score").textContent = cur ? `⭐ ${stars}` : ""; }

function listening(on) {
  document.getElementById("ear").classList.toggle("on", on);
  document.getElementById("waves").classList.toggle("on", on);
  document.getElementById("listenHint").textContent = on ? "仔細聽好！" : "聽好了嗎？";
}
function playSentence() {
  busyGen++;
  listening(true);
  say(cur.say, () => { listening(false); document.getElementById("heardBtn").classList.add("ready"); });
}
function toRetell() {
  busyGen++; stopVoice(); listening(false);
  stage("stRetell"); sfx.tap();
  say("換你說一次給媽媽聽");
}
function backToListen() { stage("stListen"); playSentence(); }

function startQuestions() { busyGen++; stopVoice(); qi = 0; showQuestion(); }
function showQuestion() {
  const [q] = cur.qs[qi];
  stage("stQuestion");
  document.getElementById("qdots").innerHTML = cur.qs.map((_, i) => `<i class="${i < qi ? "past" : i === qi ? "now" : ""}"></i>`).join("");
  document.getElementById("qNum").textContent = QNUM[qi];
  document.getElementById("qText").textContent = q;
  const b = document.getElementById("qBubble");
  b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
  sfx.pop();
  busyGen++;
  setTimeout(() => sayAll([QNUM[qi], q]), 300);
}
function playQuestion() { busyGen++; say(cur.qs[qi][0]); }

function reveal() {
  busyGen++; stopVoice();
  const [q, a, pic] = cur.qs[qi];
  stage("stAnswer");
  document.getElementById("aQ").textContent = q;
  const p = document.getElementById("aPic");
  p.innerHTML = renderPic(pic);
  p.classList.remove("pop"); void p.offsetWidth; p.classList.add("pop");
  const t = document.getElementById("aText");
  t.textContent = a;
  sfx.reveal();
  setTimeout(() => burst(p, ["✨", "⭐", "💫"], 14), 250);
  setTimeout(() => sayAll(["答案是", a], null, 120), 500);
}
function judge(ok) {
  busyGen++; stopVoice();
  const btns = document.querySelectorAll(".judge");
  btns.forEach(b => b.disabled = true);
  const next = () => {
    btns.forEach(b => b.disabled = false);
    qi++;
    if (qi < cur.qs.length) showQuestion(); else finish();
  };
  if (ok) {
    stars++; updateScore();
    sfx.good(); burst(document.getElementById("aPic"));
    say("答對了，好棒", () => setTimeout(next, 300));
  } else {
    sfx.soft();
    say("沒關係，下次加油", () => setTimeout(next, 300));
  }
}
function finish() {
  stage("stEnd");
  saveDone(cur.id, stars, cur.qs.length);
  document.getElementById("endStars").innerHTML = cur.qs.map((_, i) => `<span class="${i < stars ? "got" : "miss"}" style="animation-delay:${0.15 * i + 0.2}s">${i < stars ? "⭐" : "☆"}</span>`).join("");
  document.getElementById("endSentence").textContent = `「${cur.say}」`;
  document.getElementById("recap").innerHTML = cur.qs.map(([q, a, pic]) =>
    `<div class="rc"><div class="rpic">${renderPic(pic)}</div><div class="rq">${q}</div><div class="ra">${a}</div></div>`).join("");
  sfx.fanfare();
  setTimeout(() => burst(document.querySelector(".trophy"), undefined, 30), 200);
  setTimeout(() => burst(document.querySelector(".trophy"), undefined, 20), 700);
  say("全部答完了，你好棒");
}
function nextCard() {
  const i = CARDS.findIndex(c => c.id === cur.id);
  openCard(CARDS[(i + 1) % CARDS.length].id);
}

// Android 返回鍵 / 瀏覽器上一頁：回卡片
window.addEventListener("popstate", () => { if (document.getElementById("play").classList.contains("active")) goHome(); });
if ("speechSynthesis" in window) speechSynthesis.getVoices();
renderHome();
