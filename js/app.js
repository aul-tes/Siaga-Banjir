import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore, collection, doc, onSnapshot, query, where, setDoc, updateDoc, addDoc, deleteDoc, getDoc, writeBatch } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';
import * as SEED from './seed.js';
import { Stack, Queue, LinkedList, Tree, Graph } from './structures.js';

const app = initializeApp(firebaseConfig), auth = getAuth(app), db = getFirestore(app);
const BUILD = 'v6';
const $ = s => document.querySelector(s), root = $('#root');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const email = u => `${u.trim().toLowerCase()}@siagabanjir.app`;
const fmt = t => t ? new Date(t).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }) : '-';
const COLS = ['sensors', 'levels', 'nodes', 'roads', 'wilayah', 'logistics', 'reports', 'evac', 'roadlog'];
const S = { ...Object.fromEntries(COLS.map(c => [c, []])), users: [], feedback: [] }; let U = null, page = 'dashboard', flashMsg = null, unsubs = [], lastLevel = 0, soundOn = localStorage.getItem('sbSound') === '1';

/* ---------- util ---------- */
const flash = (m, t = 'ok') => { flashMsg = [m, t]; render(); setTimeout(() => { flashMsg = null; render(); }, 4000); };
const isStaff = () => U && (U.role === 'Relawan' || U.role === 'Admin');
const nodes = () => Object.fromEntries(S.nodes.map(n => [n.id, n]));
const roadsSorted = () => [...S.roads].sort((a, b) => a.id.length - b.id.length || a.id.localeCompare(b.id));
const levelsOf = kind => ((S.levels.find(l => l.id === kind) || {}).list || []).slice().sort((a, b) => a.min_cm - b.min_cm);
const sensors = () => S.sensors.map(s => { const lv = levelsOf(s.kind); let l = null; lv.forEach(x => { if (s.water_cm >= x.min_cm) l = x; });
  return { ...s, level: l ? l.level : 0, label: l ? l.label : 'Normal', beeps: l ? l.beeps : 0, advice: l ? l.advice : '', close: !!(l && l.close), audience: s.kind === 'kali' ? (s.covers || []) : [s.id] }; }).sort((a, b) => a.id - b.id);
const myZones = () => { if (!U || U.role !== 'Warga') return null; const n = nodes()[U.home_node]; return n && n.sensor_id ? [n.sensor_id] : []; };
const mine = s => { const z = myZones(); return z === null || s.audience.some(a => z.includes(a)); };
const homeOptions = () => S.nodes.filter(n => n.kind === 'start').map(n => ({ ...n, zone: (S.sensors.find(s => s.id === n.sensor_id) || {}).zone }));

/* ---------- pendaftaran relawan ---------- */
const SKILLS = ['Evakuasi & SAR', 'Medis & P3K', 'Logistik & dapur umum', 'Komunikasi & pendataan', 'Transportasi / perahu', 'Lainnya'];
const SHIFTS = ['Kapan saja', 'Pagi – siang', 'Sore – malam', 'Hanya akhir pekan'];
const opts = (list, sel) => list.map(x => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('');
const volFields = (v = {}) => `<label>No. HP / WhatsApp<input name="phone" type="tel" required pattern="(\\+62|0)[0-9]{8,13}" placeholder="08xxxxxxxxxx" value="${esc(v.phone)}"></label>
  <label>Keahlian utama<select name="skill" required><option value="">— pilih —</option>${opts(SKILLS, v.skill)}</select></label>
  <label>Ketersediaan<select name="availability" required>${opts(SHIFTS, v.availability)}</select></label>
  <label>Catatan (opsional)<textarea name="note" rows="2" maxlength="200" placeholder="Pengalaman, alat yang dimiliki, dll.">${esc(v.note)}</textarea></label>`;
const volData = f => ({ requested_role: 'Relawan', volunteer_status: 'pending', phone: f.phone.trim(), skill: f.skill, availability: f.availability, note: (f.note || '').trim(), requested_at: Date.now() });
const pendingVol = () => S.users.filter(u => u.role === 'Warga' && u.volunteer_status === 'pending');
const isVerified = i => i.kind === 'Laporan' ? i.status === 'Terverifikasi' : !!i.verified;
// Tugas selesai: label Selesai + (relawan pelaksana) tombol Minta verifikasi → Admin memverifikasi
const verifyUi = (i, adm) => `<div class="actions">${chip('Selesai')}${isVerified(i) ? chip('Terverifikasi') : i.verify_requested ? '<span class="status wait">Menunggu verifikasi Admin</span>' : (!adm && i.assigned === U.uid ? `<button class="btn small primary" data-reqver="${i.key}">Minta verifikasi</button>` : '')}</div>`;
const badgeOf = k => U.role !== 'Admin' ? 0 : k === 'approval' ? pendingVol().length : k === 'feedback' ? S.feedback.filter(f => f.status === 'Baru').length : k === 'reports' ? S.reports.filter(r => r.verify_requested && r.status !== 'Terverifikasi').length : k === 'evacuation' ? S.evac.filter(e => e.verify_requested && !e.verified).length : 0;
const volNotice = () => !U || U.role !== 'Warga' ? '' :
  U.volunteer_status === 'pending' ? '<div class="flash ok">⏳ Pendaftaran relawanmu sedang menunggu persetujuan Admin. Sementara itu kamu tetap bisa memakai akun sebagai Warga.</div>' :
  U.volunteer_status === 'rejected' ? '<div class="flash error">Pendaftaran relawanmu belum disetujui. Hubungi Admin untuk ditinjau ulang.</div>' : '';

/* ---------- struktur data di atas data Firestore ---------- */
const roadStack = () => { const st = new Stack(); S.roadlog.filter(l => !l.undone).sort((a, b) => a.at - b.at).forEach(l => st.push(l)); return st; };       // Stack: riwayat + Undo
const workQueue = () => { const q = new Queue(); workItems(['Menunggu']).forEach(i => q.enqueue(i)); return q; };                                         // Queue: FIFO
const logistics = pid => { const l = new LinkedList(); S.logistics.filter(x => x.posko === pid).sort((a, b) => a.seq - b.seq).forEach(x => l.insertLast(x)); return l; }; // Linked List
const tree = () => new Tree(S.wilayah);                                                                                                                      // Tree + rekursi
const graph = () => new Graph(nodes(), S.roads);                                                                                                              // Graph + Dijkstra
function workItems(st) {
  const items = [...S.evac.map(e => ({ key: 'e:' + e.id, kind: 'Evakuasi', ...e, st: e.status, node: e.from })), ...S.reports.map(r => ({ key: 'r:' + r.id, kind: 'Laporan', ...r, st: r.task_status || 'Menunggu', node: (S.roads.find(x => x.id === r.road_id) || {}).from }))];
  return items.filter(i => st.includes(i.st)).sort((a, b) => a.created - b.created);
}
function findRoute(start, end, people = 1) {
  const g = graph(), N = nodes(); if (!N[start]) return { ok: false, msg: 'Titik awal tidak dikenal.' };
  const sh = S.wilayah.filter(w => w.type === 'posko' && (w.capacity - w.occupants) >= people).map(w => w.node);
  const targets = end === 'nearest' ? sh : [end];
  if (!targets.length) return { ok: false, msg: 'Tidak ada posko dengan sisa kapasitas cukup.' };
  const p = g.dijkstra(start, targets); if (!p) return { ok: false, msg: 'Semua jalur menuju posko terputus oleh genangan.' };
  return { ok: true, nodes: p.ids.map(i => N[i]), roads: p.roads, distance: p.distance, shelter: S.wilayah.find(w => w.node === p.ids.at(-1)) };
}

/* ---------- aksi (ditulis ke Firestore) ---------- */
async function setRoad(id, flooded, source = 'manual', batch = null) {
  const r = S.roads.find(x => x.id === id); if (!r || r.flooded === flooded) return;
  const b = batch || writeBatch(db);
  b.update(doc(db, 'roads', id), { flooded, auto_blocked: source === 'sensor' && flooded });
  b.set(doc(collection(db, 'roadlog')), { road: id, old: r.flooded, new: flooded, source, uid: U.uid, undone: false, at: Date.now() });
  if (!batch) await b.commit();
}
async function undoRoad() { const e = roadStack().peek(); if (!e) return; const b = writeBatch(db); b.update(doc(db, 'roads', e.road), { flooded: e.old, auto_blocked: false }); b.update(doc(db, 'roadlog', e.id), { undone: true }); await b.commit(); flash('Perubahan terakhir dibatalkan.'); }
async function updateSensor(id, cm) {
  const s = S.sensors.find(x => x.id === id); if (!s) return; const b = writeBatch(db);
  b.update(doc(db, 'sensors', String(id)), { water_cm: cm, updated: Date.now() });
  const lv = levelsOf(s.kind); let l = null; lv.forEach(x => { if (cm >= x.min_cm) l = x; });
  if (s.kind === 'jalan') S.roads.filter(r => r.sensor_id === id).forEach(r => {
    if (l && l.close && !r.flooded) setRoad(r.id, true, 'sensor', b);
    else if (!(l && l.close) && r.flooded && r.auto_blocked) setRoad(r.id, false, 'sensor', b); });
  await b.commit(); flash(`${s.name}: ${cm} cm.`);
}
async function enqueueEvac(node, people, note, house) {
  const r = findRoute(node, 'nearest', people), data = { uid: U.uid, from: node, people, note, house, status: 'Menunggu', created: Date.now() };
  if (r.ok) Object.assign(data, { route: r.nodes.map(n => n.name).join(' → '), distance: r.distance, shelter: r.shelter.id });
  await addDoc(collection(db, 'evac'), data); flash('Permintaan evakuasi masuk antrean.');
}
async function takeTask(key) {
  const [t, id] = key.split(':'), first = workQueue().peek();
  if (first && first.key !== key && !confirm('Tugas ini bukan yang paling awal di antrean (FIFO). Tetap ambil?')) return;
  await updateDoc(doc(db, t === 'e' ? 'evac' : 'reports', id), t === 'e' ? { status: 'Diproses', assigned: U.uid, assigned_name: U.name } : { task_status: 'Diproses', assigned: U.uid, assigned_name: U.name });
}
async function completeTask(key) {
  const [t, id] = key.split(':'); const b = writeBatch(db);
  if (t === 'e') { const e = S.evac.find(x => x.id === id), w = S.wilayah.find(x => x.id === e.shelter);
    b.update(doc(db, 'evac', id), { status: 'Selesai', finished: Date.now(), assigned: e.assigned || U.uid, assigned_name: e.assigned_name || U.name }); if (w) b.update(doc(db, 'wilayah', w.id), { occupants: Math.min(w.capacity, w.occupants + e.people) }); }
  else { const r = S.reports.find(x => x.id === id); b.update(doc(db, 'reports', id), { task_status: 'Selesai', finished: Date.now(), assigned: r.assigned || U.uid, assigned_name: r.assigned_name || U.name }); }
  await b.commit();
  {   // tugas selesai → tawarkan langsung minta verifikasi Admin (bisa juga nanti lewat tombol "Minta verifikasi")
    const col = t === 'e' ? 'evac' : 'reports';
    if (confirm('Tugas selesai.\n\nMinta Admin memverifikasi sekarang?')) { await updateDoc(doc(db, col, id), { verify_requested: true, verify_requested_at: Date.now() }); flash('Tugas selesai & permintaan verifikasi dikirim ke Admin.'); }
    else flash('Tugas selesai. Klik "Minta verifikasi" bila sudah siap.'); }
}

/* ---------- sirine & suara ---------- */
let actx = null;
function siren(n, speech) {
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); for (let i = 0; i < n; i++) { const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * .6; o.frequency.value = 880; g.gain.setValueAtTime(.15, t); g.gain.setValueAtTime(0, t + .4); o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + .45); }
    if (speech && 'speechSynthesis' in window) setTimeout(() => { const u = new SpeechSynthesisUtterance(speech); u.lang = 'id-ID'; speechSynthesis.speak(u); }, n * 600 + 200); } catch (e) {}
}
function checkSiren() {
  const top = sensors().filter(mine).sort((a, b) => b.level - a.level)[0], lv = top ? top.level : 0;
  if (soundOn && lv > lastLevel && top) siren(top.beeps, `Perhatian. ${top.name} ${top.water_cm} sentimeter. Status ${top.label}. ${top.advice}`); lastLevel = lv;
}

/* ---------- tampilan ---------- */
const NAV = {
  Warga: [['dashboard', 'Overview'], ['map', 'Peta kawasan'], ['reports', 'Laporan banjir'], ['evacuation', 'Evakuasi & rute'], ['apply', 'Jadi relawan'], ['feedback', 'Bantuan & masukan']],
  Relawan: [['dashboard', 'Overview'], ['map', 'Peta kawasan'], ['evacuation', 'Evakuasi & rute'], ['volunteer', 'Koordinasi relawan'], ['posko', 'Posko & logistik'], ['feedback', 'Bantuan & masukan']],
  Admin: [['dashboard', 'Overview'], ['map', 'Peta kawasan'], ['reports', 'Laporan banjir'], ['evacuation', 'Evakuasi & rute'], ['posko', 'Posko & logistik'], ['sensors', 'Sensor & sirine'], ['approval', 'Relawan baru'], ['feedback', 'Bantuan & masukan']]
};
const head = (k, t, em, p) => `<div class="page-heading"><div><span class="kicker blue">${k}</span><h1>${t} <em>${em}</em></h1><p>${p}</p></div></div>`;
const chip = s => `<span class="status ${s === 'Selesai' || s === 'Terverifikasi' ? 'ok' : 'wait'}">${esc(s)}</span>`;

const routeOf = i => { const w = i.kind === 'Evakuasi' ? S.wilayah.find(x => x.id === i.shelter) : null; return w ? findRoute(i.node, w.node, i.people || 1) : findRoute(i.node, 'nearest', i.people || 1); };
const myActive = () => workItems(['Diproses']).filter(i => i.assigned === U.uid);
function evacRoutes() {   // arah evakuasi untuk semua tugas (permintaan evakuasi & laporan) yang sedang dikerjakan relawan ini
  const N = nodes();
  return myActive().map(i => { const r = routeOf(i), n0 = N[i.node], label = (i.house ? 'Rumah ' + i.house : i.area);
    return (n0 ? `<circle class="evac-start" cx="${n0.x}" cy="${n0.y}" r="11"><title>${esc(label)}</title></circle>` : '') +
      (r.ok ? `<polyline class="evac-line" marker-end="url(#evacArrow)" points="${r.nodes.map(n => n.x + ',' + n.y).join(' ')}"><title>${esc(label)} → ${esc(r.shelter ? r.shelter.name : '')}</title></polyline>` : ''); }).join('');
}
function mapSvg(evac = false) {
  const N = nodes(), rs = roadsSorted(); let houses = '';
  [[45,155,220,38],[350,150,300,42],[735,155,220,38],[45,235,220,55],[350,235,125,55],[535,235,115,55],[735,235,220,55],[45,340,220,58],[350,340,125,58],[535,340,115,58],[735,340,220,58],[350,445,300,42],[735,445,220,35]]
    .forEach(([x, y, w, h]) => { const c = Math.max(2, Math.floor(w / 42)), r = Math.max(1, Math.floor(h / 30));
      for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) houses += `<g class="house"><rect x="${x + j * w / c + 3}" y="${y + i * h / r + 3}" width="${w / c - 7}" height="${h / r - 7}" rx="4"/></g>`; });
  const line = r => `M${N[r.from].x} ${N[r.from].y} L${N[r.to].x} ${N[r.to].y}`;
  const waiting = workItems(['Menunggu', 'Diproses']).filter(i => N[i.node]).map((i, k) => `<circle cx="${N[i.node].x + 12}" cy="${N[i.node].y - 12 - k * 2}" r="9" fill="${i.st === 'Diproses' ? '#2f8fc2' : '#e8923a'}"/><text x="${N[i.node].x + 12}" y="${N[i.node].y - 8 - k * 2}" text-anchor="middle" fill="#fff" font-size="12" font-weight="700">!</text>`).join('');
  return `<svg class="neighborhood-map" id="neighborhoodMap" viewBox="0 0 1000 620" xmlns="http://www.w3.org/2000/svg"><rect width="1000" height="620" fill="#e7f1e9"/>
  <g class="road-base"><path d="M-20 205 H1020"/><path d="M-20 420 H1020"/><path d="M300 -20 V650"/><path d="M690 -20 V650"/><path d="M70 310 H930"/><path d="M500 100 V530"/></g>
  <g class="flood-bands">${rs.filter(r => r.flooded).map(r => `<path class="flood-band" d="${line(r)}"/>`).join('')}</g>
  <g class="road-segments">${rs.map(r => `<path data-road="${r.id}" data-name="${esc(r.name)}" class="road-hit ${r.flooded ? 'closed' : ''}" d="${line(r)}"><title>${esc(r.name)} — ${r.flooded ? 'TERGENANG' : 'aman'}</title></path>`).join('')}</g>
  <g class="houses">${houses}</g><g id="routeLayer"></g>${evac ? `<defs><marker id="evacArrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="#d6336c"/></marker></defs><g class="evac-layer">${evacRoutes()}</g>` : ''}
  <g class="graph-points">${S.nodes.map(n => `<circle class="gp ${n.kind}" cx="${n.x}" cy="${n.y}" r="${n.kind === 'junction' ? 5 : 9}"><title>${esc(n.name)}</title></circle>`).join('')}</g>
  <g>${waiting}</g></svg>`;
}
function banner() {
  const ss = sensors(), top = ss.filter(s => s.level && mine(s)).sort((a, b) => b.level - a.level)[0];
  if (top) return [`alert-banner lvl${top.level} show`, `<b>SIAGA ${top.level} • ${esc(top.label)}</b> — ${esc(top.name)}: ${top.water_cm} cm. Sirine ${top.beeps}× bunyi. <span class="advice">${esc(top.advice)}</span>`];
  const o = ss.filter(s => s.level); return o.length && myZones() !== null ? ['alert-banner info show', `ℹ ${o.length} zona lain sedang siaga. Zonamu masih aman.`] : ['alert-banner', ''];
}
const P = {};
function oceanScene(id = 'fbdb') {
  // SVG ini mengikuti ilustrasi ocean_scene() pada versi PHP.
  let seed = 7, stars = '';
  const rnd = max => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 * max; };
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(rnd(1601)), y = 470 + Math.floor(rnd(431));
    const r = (3 + Math.floor(rnd(12))) / 10, o = (25 + Math.floor(rnd(66))) / 100;
    stars += `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${o}"/>`;
  }
  return `<svg class="ocean-scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9cce2"/><stop offset=".6" stop-color="#d9dfec"/><stop offset="1" stop-color="#e9e6ee"/></linearGradient>
    <linearGradient id="${id}sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b7f9b"/><stop offset=".12" stop-color="#1b5774"/><stop offset=".38" stop-color="#0b2e46"/><stop offset="1" stop-color="#050e1c"/></linearGradient>
    <radialGradient id="${id}glow" cx=".5" cy=".5" r=".5"><stop offset=".7" stop-color="#9fd8ff" stop-opacity="0"/><stop offset=".95" stop-color="#9fd8ff" stop-opacity=".55"/><stop offset="1" stop-color="#9fd8ff" stop-opacity="0"/></radialGradient>
    <linearGradient id="${id}crest" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#b9d3e4" stop-opacity=".5"/></linearGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#${id}sky)"/>
  <path d="M980 370 C1040 350 1080 300 1160 292 C1230 285 1260 262 1330 258 C1420 252 1500 245 1600 262 L1600 420 L980 420Z" fill="#3a5560"/>
  <path d="M980 372 C1050 352 1090 318 1170 312 C1240 306 1290 282 1360 282 C1450 282 1530 270 1600 286 L1600 420 L980 420Z" fill="#274552" opacity=".85"/>
  <path d="M0 420 L0 250 C60 240 150 255 215 300 C270 338 330 372 420 392 C330 396 200 400 0 420Z" fill="url(#${id}crest)"/>
  <path d="M0 330 C70 310 150 330 210 370 C260 400 330 410 420 408 L0 440Z" fill="#cfe2ee" opacity=".55"/>
  <rect y="395" width="1600" height="505" fill="url(#${id}sea)"/>
  <g class="wave-a"><path d="M-200 412 C-100 400 0 424 100 412 S300 400 400 414 S600 424 700 412 S900 400 1000 414 S1200 424 1300 412 S1500 400 1600 414 S1800 424 1900 412 L1900 440 L-200 440Z" fill="#7fb7cf" opacity=".28"/></g>
  <g class="wave-b"><path d="M-200 440 C-100 430 0 450 100 440 S300 430 400 442 S600 452 700 440 S900 430 1000 442 S1200 452 1300 440 S1500 430 1600 442 S1800 452 1900 440 L1900 470 L-200 470Z" fill="#2b7391" opacity=".35"/></g>
  <rect y="470" width="1600" height="3" fill="#fff" opacity=".08"/>${stars}
  <g transform="translate(1180 690)"><circle r="190" fill="#04101d" opacity=".78"/><circle r="190" fill="none" stroke="#9fd8ff" stroke-opacity=".5" stroke-width="2"/><circle r="205" fill="url(#${id}glow)"/></g>
  </svg>`;
}
P.dashboard = () => { const ss = sensors(), rs = S.roads, tot = tree().rekap(), rep = [...S.reports].sort((a, b) => b.created - a.created);
  const mx = { jalan: (levelsOf('jalan')[3]?.min_cm || 120) * 1.25, kali: (levelsOf('kali')[3]?.min_cm || 250) * 1.25 };
  const active = ss.filter(s => s.level && mine(s)).length;
  return `<section class="hero-frame mini">${oceanScene('fbdb')}
    <div class="hero-title"><h1><span class="t-big">SIAGA</span><span class="t-thin">BANJIR</span></h1>
      <p>${active ? `⚠ ${active} zona sedang siaga — lihat peringatan di atas.` : 'Semua zona terpantau normal. Sensor diperbarui otomatis tiap 5 detik.'}</p>
      <a class="round-btn" href="#ringkasan" onclick="document.getElementById(&quot;ringkasan&quot;).scrollIntoView({behavior:&quot;smooth&quot;});return false">LIHAT<i>⌄</i></a></div>
    <div class="hero-chips"><span>● PEMANTAUAN AKTIF</span><span>${ss.length} SENSOR</span><span>${rs.length} RUAS</span></div>
  </section><span id="ringkasan"></span>
  <section class="sensor-strip" id="sensorStrip">${ss.map(s => `<article class="sensor-card ${s.level ? 'danger' : ''} l${s.level}" data-sensor="${s.id}"><div class="metric-top"><span>${esc(s.zone || s.name)}${U.role === 'Warga' && mine(s) ? `<em class="zone-tag">${s.kind === 'kali' ? 'Mengalir ke zonamu' : 'Zona kamu'}</em>` : ''}<em class="kind-tag">${s.kind === 'kali' ? '🌊 kali/selokan' : '🛣 jalan'}</em></span><i>≈</i></div><strong>${s.water_cm}<small> cm</small></strong><div class="bar"><span style="width:${Math.min(100, Math.round(s.water_cm / mx[s.kind] * 100))}%"></span></div><small><span class="level-chip l${s.level}">${s.level ? 'SIAGA ' + s.level + ' • ' + esc(s.label) : 'Normal'}</span> ${s.beeps ? 'Sirine ' + s.beeps + '× bunyi' : 'Sirine mati'}</small></article>`).join('')}</section>
  ${U.role === 'Warga' ? `<section class="panel" style="margin-bottom:18px"><label><b>Lokasi rumahku</b><select id="homeSel">${homeOptions().map(o => `<option value="${o.id}" ${U.home_node === o.id ? 'selected' : ''}>${esc(o.name)} — zona ${esc(o.zone || '-')}</option>`).join('')}</select></label></section>` : ''}
  <div class="metric-grid"><article class="metric"><div class="metric-top"><span>Ruas tergenang</span><i>≈</i></div><strong>${rs.filter(r => r.flooded).length}</strong><small>Dari ${rs.length} ruas jalan</small></article>
  <article class="metric"><div class="metric-top"><span>Laporan menunggu</span><i>◷</i></div><strong>${S.reports.filter(r => r.status !== 'Terverifikasi').length}</strong><small>Dari ${S.reports.length} laporan warga</small></article>
  <article class="metric"><div class="metric-top"><span>Antrean evakuasi</span><i>⇢</i></div><strong>${workQueue().size()}</strong><small>${workItems(['Diproses']).length} tugas sedang berjalan</small></article>
  <article class="metric"><div class="metric-top"><span>Pengungsi / sisa kapasitas</span><i>⌂</i></div><strong>${tot.occupants} <small style="font-size:14px">/ ${tot.sisa}</small></strong><small>Dari ${tot.posko} posko</small></article></div>
  <div class="section-title"><div><span class="kicker blue">PANTAUAN WILAYAH</span><h2>Situasi <em>terkini</em></h2></div><a href="#reports" class="text-link">${U.role === 'Relawan' ? '' : 'Lihat semua laporan →'}</a></div>
  <div class="dashboard-grid"><section class="panel map-preview"><div class="panel-head"><div><b>Denah kawasan Ketintang</b><small>Jaringan jalan • biru = tergenang/ditutup</small></div><a href="#map">Perbesar ↗</a></div>${mapSvg()}
    <div class="map-foot"><span><i class="legend-blue"></i> Genangan</span><span><i class="legend-green"></i> Jalur aman</span><span><i class="legend-pin"></i> Fasilitas</span></div></section>
  <section class="panel recent-panel"><div class="panel-head"><div><b>Laporan terbaru</b><small>Informasi dari warga</small></div><span class="tiny-count">${rep.length} laporan</span></div>${rep.slice(0, 4).map(r => `<div class="mini-report"><span class="report-symbol">≋</span><div><b>${esc(r.area)}</b><small>${esc(r.description)}</small></div>${chip(r.status)}</div>`).join('') || '<p class="empty">Belum ada laporan.</p>'}</section></div>`; };
P.map = () => { const st = roadStack();
  return head('PETA KAWASAN', 'Peta kawasan', 'Ketintang.', 'Biru = tergenang. Relawan/Admin dapat mengubah status ruas dengan klik.') + `<div class="map-layout"><section class="panel large-map-panel"><div class="map-canvas" id="mapCanvas">${mapSvg()}</div></section>
  <aside class="panel map-side"><span class="kicker blue">STATUS RUAS JALAN</span>${isStaff() ? `<button class="btn outline" data-act="undo" ${st.isEmpty() ? 'disabled' : ''}>↶ Batalkan perubahan terakhir</button><small class="muted"> ${st.size()} perubahan tersimpan</small>` : ''}
  <div class="road-list">${roadsSorted().map(r => `<div class="road-row"><span class="road-indicator ${r.flooded ? 'wet' : 'dry'}"></span><div><b><span class="road-code">${r.id.toUpperCase()}</span>${esc(r.name)}</b><small>${r.flooded ? 'Tergenang / ditutup' + (r.auto_blocked ? ' (otomatis)' : '') : 'Aman dilalui'} • bobot ${r.w}</small></div>${isStaff() ? `<button class="switch ${r.flooded ? 'on' : ''}" data-road="${r.id}"></button>` : ''}</div>`).join('')}</div></aside></div>`; };
P.reports = () => { const adm = U.role === 'Admin', list = new LinkedList(); [...S.reports].sort((a, b) => a.created - b.created).forEach(r => list.insertLast(r));
  const form = `<section class="panel form-panel"><form id="repForm" class="report-form"><label>Ruas jalan<select name="road">${roadsSorted().map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select></label>
  <label>Tinggi genangan (cm)<input type="number" name="depth" min="0" max="300" required></label><label>No. rumah<input name="house" maxlength="30"></label><label>Keterangan<textarea name="desc" required maxlength="200"></textarea></label><button class="btn primary">Kirim laporan</button></form></section>`;
  // Tombol verifikasi (Admin/Relawan) baru aktif setelah relawan menyelesaikan tugas lapangan laporan tersebut.
  const verify = r => !isStaff() || r.status === 'Terverifikasi' ? '' : r.task_status === 'Selesai' ? `<button class="table-action" data-verify="${r.id}">Verifikasi</button>` : `<button class="table-action" disabled title="Aktif setelah relawan menyelesaikan tugas">Verifikasi</button>`;
  const prog = r => isStaff() ? `<div><b>Status tugas:</b> ${esc(r.task_status || 'Menunggu')}</div>${r.assigned_name ? '<div><b>Dikerjakan oleh:</b> ' + esc(r.assigned_name) + '</div>' : ''}${r.verify_requested && r.status !== 'Terverifikasi' ? '<div>🔔 Relawan meminta verifikasi</div>' : ''}` : '';
  const tbl = `<section class="panel table-panel"><div class="panel-head"><b>${adm ? 'Laporan yang masuk' : 'Daftar laporan'}</b><span class="tiny-count">${S.reports.length}</span></div>${list.toArray().reverse().map(r => `<div class="task-row"><div><b>${esc(r.area)}</b> • ${r.depth} cm<div class="task-meta"><div><b>Keterangan:</b> ${esc(r.description)}</div>${r.house ? '<div><b>No. rumah:</b> ' + esc(r.house) + '</div>' : ''}<div><b>Waktu:</b> ${fmt(r.created)}</div>${prog(r)}</div></div>${chip(r.status)}${verify(r)}</div>`).join('') || '<p class="empty">Belum ada laporan.</p>'}</section>`;
  return head('LAPORAN WARGA', 'Laporan', 'banjir.', adm ? 'Laporan yang masuk. Verifikasi aktif setelah relawan menyelesaikan tugasnya.' : 'Laporan masuk ke antrean tugas lapangan.') + (adm ? tbl : `<div class="dashboard-grid">${form}${tbl}</div>`); };
P.evacuation = () => { const N = S.nodes.filter(n => n.kind !== 'junction'), warga = U.role === 'Warga', rel = U.role === 'Relawan', adm = U.role === 'Admin';
  const mineEv = S.evac.filter(e => adm || e.uid === U.uid).sort((a, b) => b.created - a.created);   // Admin: semua; Warga: miliknya
  // Relawan: hanya tugas yang ia ambil di Koordinasi relawan (permintaan evakuasi maupun laporan)
  const act = rel ? myActive().sort((a, b) => a.created - b.created) : [], fin = rel ? workItems(['Selesai']).filter(i => i.assigned === U.uid).sort((a, b) => b.created - a.created).slice(0, 5) : [];
  const trow = i => { const r = i.st === 'Diproses' ? routeOf(i) : null, meta = r ? (r.ok ? esc(r.nodes.map(n => n.name).join(' → ')) + ' • jarak ' + r.distance : '⚠ ' + esc(r.msg)) : esc(i.route || i.description || '');
    return `<div class="task-row"><div><span class="chip ${i.kind === 'Evakuasi' ? 'evac' : 'lap'}">${i.kind}</span> <b>${esc(i.house ? 'Rumah ' + i.house : i.area)}</b>${i.people ? ' • ' + i.people + ' orang' : ''}<div class="task-meta">${meta} • ${fmt(i.created)}</div></div>${i.st === 'Diproses' ? `<button class="btn small primary" data-done="${i.key}">Selesaikan</button>` : verifyUi(i, false)}</div>`; };
  const list = rel ? [...act, ...fin].map(trow).join('') : mineEv.map(e => `<div class="task-row"><div><b>Rumah ${esc(e.house)}</b> • ${e.people} orang<div class="task-meta"><div><b>Rute:</b> ${esc(e.route || 'Rute belum tersedia')}${e.distance ? ' (jarak ' + e.distance + ')' : ''}</div><div><b>Waktu:</b> ${fmt(e.created)}</div>${adm && e.assigned_name ? '<div><b>Dikerjakan oleh:</b> ' + esc(e.assigned_name) + '</div>' : ''}${adm && e.verify_requested && !e.verified ? '<div>🔔 Relawan meminta verifikasi</div>' : ''}</div></div>${adm ? `<div class="actions">${chip(e.status)}${e.verified ? chip('Terverifikasi') : e.status === 'Selesai' ? `<button class="table-action" data-verev="${e.id}">Verifikasi</button>` : '<button class="table-action" disabled title="Aktif setelah relawan menyelesaikan tugas">Verifikasi</button>'}</div>` : chip(e.status)}</div>`).join('');
  return head('EVAKUASI', 'Evakuasi &', 'rute aman.', 'Rute dihitung dengan Dijkstra dan menghindari ruas tergenang.') + `<div class="dashboard-grid"${warga ? '' : ' style="grid-template-columns:1fr"'}><section class="panel route-panel"><div class="route-controls"><label>Dari<select id="rs">${S.nodes.map(n => `<option value="${n.id}" ${U.home_node === n.id ? 'selected' : ''}>${esc(n.name)}</option>`).join('')}</select></label>
  <label>Ke<select id="re"><option value="nearest">Posko terdekat yang muat</option>${N.filter(n => n.kind === 'shelter').map(n => `<option value="${n.id}">${esc(n.name)}</option>`).join('')}</select></label><button class="btn primary" id="findRoute">Cari rute</button></div><div class="route-result" id="routeResult">Pilih titik lalu cari rute.</div><div class="map-canvas">${mapSvg(rel)}</div>${rel ? '<div class="map-foot"><span><i class="legend-evac"></i> Arah evakuasi dari lokasi tugas yang sedang kamu kerjakan</span></div>' : ''}</section>
  ${warga ? `<section class="panel form-panel"><b>Minta evakuasi</b><form id="evForm" class="report-form"><label>Lokasi<select name="node">${N.map(n => `<option value="${n.id}">${esc(n.name)}</option>`).join('')}</select></label><label>Jumlah orang<input type="number" name="people" min="1" max="50" value="1" required></label><label>No. rumah<input name="house" required maxlength="30"></label><label>Catatan<input name="note" maxlength="200"></label><button class="btn primary">Kirim permintaan</button></form></section>` : ''}</div>
  <section class="panel" style="margin-top:18px"><div class="panel-head"><b>${adm ? 'Semua permintaan' : rel ? 'Tugas yang kuambil' : 'Permintaan saya'}</b><span class="tiny-count">${rel ? act.length + fin.length : mineEv.length}</span></div>${list || `<p class="empty">${rel ? 'Belum ada tugas yang kamu ambil. Ambil tugas di menu Koordinasi relawan.' : 'Belum ada permintaan.'}</p>`}</section>`; };
P.volunteer = () => { const adm = U.role === 'Admin', q = workQueue().a, act = workItems(['Diproses']), allDone = workItems(['Selesai']), recent = new Set(allDone.slice(-5).map(i => i.key)),
    done = allDone.filter(i => recent.has(i.key) || (!isVerified(i))).reverse();   // laporan belum terverifikasi tetap tampil
  const nm = i => i.assigned_name || (i.assigned === U.uid ? U.name : (S.users.find(u => u.id === i.assigned) || {}).name) || '(nama belum tercatat)';   // nama relawan pelaksana
  const doneBtn = i => verifyUi(i, adm);
  const row = (i, btn, who) => `<div class="task-row"><div><span class="chip ${i.kind === 'Evakuasi' ? 'evac' : 'lap'}">${i.kind}</span> <b>${esc(i.house ? 'Rumah ' + i.house : i.area)}</b>${who ? ` <span class="chip house">👤 ${esc(nm(i))}</span>` : ''}<div class="task-meta">${esc(i.route || i.description || '')} • ${fmt(i.created)}</div></div>${btn}</div>`;
  return head('KOORDINASI', 'Tugas', 'lapangan.', adm ? 'Pantauan Admin: antrean FIFO dan relawan yang mengerjakan tiap tugas.' : 'Antrean FIFO: yang masuk paling awal ada di atas.') + `<section class="panel"><div class="panel-head"><b>Antrean evakuasi</b><span class="tiny-count">${q.length}</span></div>${q.map((i, k) => row(i, `${k === 0 ? '<span class="first-tag">Paling awal</span>' : ''}${adm ? '' : `<button class="btn small primary" data-take="${i.key}">Ambil tugas</button>`}`)).join('') || '<p class="empty">Antrean kosong.</p>'}</section>
  <section class="panel" style="margin-top:18px"><div class="panel-head"><b>Sedang dikerjakan</b><span class="tiny-count">${act.length}</span></div>${act.map(i => row(i, adm ? chip('Diproses') : `<button class="btn small primary" data-done="${i.key}">Selesaikan</button>`, true)).join('') || '<p class="empty">Tidak ada.</p>'}</section>
  <section class="panel" style="margin-top:18px"><div class="panel-head"><b>Selesai (terbaru)</b></div>${done.map(i => row(i, doneBtn(i), true)).join('') || '<p class="empty">Belum ada.</p>'}</section>`; };
P.posko = () => { const t = tree(), tot = t.rekap(), pk = S.wilayah.filter(w => w.type === 'posko');
  return head('POSKO & LOGISTIK', 'Posko &', 'logistik.', 'Pohon wilayah dengan rekap rekursif; logistik disimpan sebagai Linked List.') + `<div class="structure-grid"><section class="panel structure-card"><b>Pohon wilayah</b><div class="tree-list">${t.preorder().map(([n, d]) => `<div class="tree-row" style="margin-left:${d * 18}px"><span class="t-type">${n.type}</span> ${esc(n.name)}${n.type === 'posko' ? ` — ${n.occupants}/${n.capacity}` : ''}</div>`).join('')}</div><p class="muted">Total kapasitas ${tot.capacity}, pengungsi ${tot.occupants}, sisa ${tot.sisa}.</p></section>
  ${pk.map(p => `<section class="panel structure-card"><b>${esc(p.name)}</b> <small class="muted">${p.occupants}/${p.capacity} orang</small>${isStaff() ? `<form data-occ="${p.id}" class="inline-form"><input type="number" name="occ" min="0" max="${p.capacity}" value="${p.occupants}"><button class="btn small outline">Ubah pengungsi</button></form>` : ''}
  <div class="linked-visual">${logistics(p.id).toArray().map(x => `<div class="logi-row"><span class="linked-node ${x.avail >= x.needed ? 'full' : ''}">${esc(x.item)}</span> ${isStaff() ? `<input type="number" min="0" value="${x.avail}" data-logi="${x.id}" style="width:70px">` : x.avail} / ${x.needed}${isStaff() ? ` <button class="table-action danger" data-logdel="${x.id}">hapus</button>` : ''}</div>`).join('') || '<p class="empty">Belum ada logistik.</p>'}</div>
  ${isStaff() ? `<form data-logadd="${p.id}" class="logi-add"><input name="item" placeholder="Barang" required><input name="needed" type="number" min="1" placeholder="Butuh" required style="width:80px"><button class="btn small primary">Tambah</button></form>` : ''}</section>`).join('')}</div>`; };
P.sensors = () => head('PERINGATAN DINI', 'Simulator', 'sensor.', 'Ubah tinggi air; sirine, banner, dan penutupan jalan mengikuti tingkat siaga. (Alat ESP32 dapat menulis ke Firestore, lihat README.)') +
  `<div class="structure-grid">${sensors().map(s => `<section class="panel structure-card sensor-panel ${s.level ? 'danger' : ''}"><span class="kicker blue">${s.kind === 'kali' ? 'SENSOR KALI/SELOKAN' : 'SENSOR GENANGAN'} #${s.id}</span><b>${esc(s.name)}</b><br><span class="level-chip l${s.level}">${s.level ? 'SIAGA ' + s.level + ' • ' + esc(s.label) : 'Normal'}</span>
  <form data-sens="${s.id}" class="inline-form"><input type="range" min="0" max="${levelsOf(s.kind)[3]?.min_cm * 1.25 || 150}" value="${s.water_cm}" oninput="this.nextElementSibling.value=this.value"><output>${s.water_cm}</output> cm <button class="btn small primary">Terapkan</button></form></section>`).join('')}</div>`;

P.apply = () => { const st = U.volunteer_status;
  const sum = `<div class="task-meta">📞 ${esc(U.phone || '-')} • ${esc(U.skill || '-')} • ${esc(U.availability || '-')}${U.note ? ' • “' + esc(U.note) + '”' : ''}</div>`;
  const body = st === 'pending' ? `<b>Status: menunggu persetujuan</b>${sum}<p class="muted">Admin akan meninjau pendaftaranmu. Begitu disetujui, menu relawan terbuka otomatis.</p>`
    : st === 'rejected' ? `<b>Status: belum disetujui</b>${sum}<p class="muted">Hubungi Admin bila ingin ditinjau ulang.</p>`
    : `<form id="applyForm" class="report-form">${volFields()}<button class="btn primary">Kirim pendaftaran relawan</button></form>`;
  return head('RELAWAN', 'Jadi', 'relawan.', 'Ajukan diri untuk membantu evakuasi dan posko. Admin akan meninjau pendaftaranmu.') + `<section class="panel form-panel">${body}</section>`; };
P.approval = () => { const vols = S.users.filter(u => u.requested_role === 'Relawan' || u.role === 'Relawan'),
    pend = pendingVol().sort((a, b) => (a.requested_at || 0) - (b.requested_at || 0)), rej = vols.filter(u => u.role === 'Warga' && u.volunteer_status === 'rejected'), ok = vols.filter(u => u.role === 'Relawan');
  const row = (u, btns) => `<div class="task-row"><div><b>${esc(u.name)}</b> <small class="muted">@${esc(u.username)}</small><div class="task-meta">${u.phone ? '📞 ' + esc(u.phone) + ' • ' : ''}${esc(u.skill || '-')} • ${esc(u.availability || '-')}${u.note ? ' • “' + esc(u.note) + '”' : ''}${u.requested_at ? ' • ' + fmt(u.requested_at) : ''}</div></div><div class="actions">${btns}</div></div>`;
  const yes = u => `<button class="btn small primary" data-approve="${u.id}">Setujui</button>`;
  return head('ADMIN', 'Persetujuan', 'relawan.', 'Pendaftar relawan baru berstatus Warga sampai kamu menyetujuinya.') +
  `<section class="panel"><div class="panel-head"><b>Menunggu persetujuan</b><span class="tiny-count">${pend.length}</span></div>${pend.map(u => row(u, yes(u) + `<button class="table-action danger" data-reject="${u.id}">Tolak</button>`)).join('') || '<p class="empty">Tidak ada pendaftar baru.</p>'}</section>
  <section class="panel" style="margin-top:18px"><div class="panel-head"><b>Relawan aktif</b><span class="tiny-count">${ok.length}</span></div>${ok.map(u => row(u, `<button class="table-action danger" data-revoke="${u.id}">Cabut</button>`)).join('') || '<p class="empty">Belum ada.</p>'}</section>
  ${rej.length ? `<section class="panel" style="margin-top:18px"><div class="panel-head"><b>Ditolak / dicabut</b><span class="tiny-count">${rej.length}</span></div>${rej.map(u => row(u, yes(u))).join('')}</section>` : ''}`; };

const FB_CATS = ['Saran', 'Masalah / bug', 'Pertanyaan', 'Lainnya'];
const FAQ = {
  Warga: [['Bagaimana cara melapor banjir?', 'Buka menu Laporan banjir, pilih ruas jalan, isi tinggi genangan dan keterangan, lalu kirim. Relawan akan menindaklanjuti dan Admin memverifikasinya setelah tugas selesai.'],
    ['Bagaimana cara meminta evakuasi?', 'Buka Evakuasi & rute, isi lokasi, jumlah orang, dan nomor rumah di bagian Minta evakuasi. Permintaan masuk antrean dan dikerjakan relawan sesuai urutan masuk.'],
    ['Apa arti tingkat siaga?', 'Siaga 1–4 menunjukkan tinggi air di zonamu; makin besar angkanya makin berbahaya. Aktifkan tombol Suara di atas agar sirine dan suara peringatan berbunyi.'],
    ['Bagaimana mengganti lokasi rumah?', 'Di halaman Overview, ubah pilihan Lokasi rumahku. Peringatan akan menyesuaikan zona barumu.'],
    ['Bagaimana cara menjadi relawan?', 'Buka menu Jadi relawan, isi data singkat, lalu tunggu persetujuan Admin.']],
  Relawan: [['Bagaimana cara mengambil tugas?', 'Buka Koordinasi relawan. Antrean berurutan (FIFO), jadi kerjakan yang berlabel Paling awal dulu. Klik Ambil tugas, lalu Selesaikan setelah beres.'],
    ['Bagaimana mengubah status jalan?', 'Di Peta kawasan, klik ruas jalan atau gunakan saklar di daftar. Salah klik? Pakai tombol Batalkan perubahan terakhir.'],
    ['Bagaimana memperbarui posko dan logistik?', 'Buka Posko & logistik untuk mengubah jumlah pengungsi dan stok barang tiap posko.'],
    ['Bagaimana laporan banjir ditangani?', 'Laporan warga masuk ke antrean di Koordinasi relawan bersama permintaan evakuasi. Ambil tugas, kerjakan, lalu klik Selesaikan.'],
    ['Bagaimana meminta verifikasi laporan?', 'Setelah tugas (laporan atau evakuasi) selesai, klik Minta verifikasi di Evakuasi & rute atau di bagian Selesai Koordinasi relawan agar Admin memverifikasinya.'],
    ['Apa arti garis merah muda di peta evakuasi?', 'Itu arah evakuasi dari lokasi tugas yang sedang kamu kerjakan (permintaan evakuasi maupun laporan) menuju posko. Titik merah muda menandai lokasi tugas. Jalur menyesuaikan otomatis bila ada jalan yang tergenang.']]
};
P.feedback = () => {
  const adm = U.role === 'Admin', fb = [...S.feedback].sort((a, b) => b.created - a.created), st = s => `<span class="status ${s === 'Ditangani' ? 'ok' : 'wait'}">${esc(s)}</span>`;
  if (adm) return head('ADMIN', 'Bantuan &', 'masukan.', 'Masukan, pertanyaan, dan laporan masalah dari warga dan relawan.') +
    `<section class="panel"><div class="panel-head"><b>Masukan masuk</b><span class="tiny-count">${fb.filter(f => f.status === 'Baru').length} baru / ${fb.length}</span></div>${fb.map(f => `<div class="task-row"><div><span class="chip ${f.role === 'Relawan' ? 'evac' : 'lap'}">${esc(f.role)}</span> <b>${esc(f.name)}</b> <span class="chip">${esc(f.category)}</span><div class="task-meta" style="white-space:pre-wrap">${esc(f.message)}\n${fmt(f.created)}</div></div><div class="actions">${st(f.status)}${f.status !== 'Ditangani' ? `<button class="table-action" data-fbdone="${f.id}">Tandai ditangani</button>` : ''}</div></div>`).join('') || '<p class="empty">Belum ada masukan.</p>'}</section>`;
  return head('BANTUAN', 'Bantuan &', 'masukan.', 'Panduan singkat dan tempat menyampaikan saran atau masalah kepada Admin.') +
    `<div class="dashboard-grid"><section class="panel"><div class="panel-head"><b>Pertanyaan umum</b></div>${(FAQ[U.role] || []).map(([q, a]) => `<details class="faq"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
    <section class="panel form-panel"><b>Kirim masukan</b><form id="fbForm" class="report-form"><label>Kategori<select name="category">${opts(FB_CATS)}</select></label><label>Pesan<textarea name="message" required minlength="5" maxlength="1000" rows="4"></textarea></label><button class="btn primary">Kirim ke Admin</button></form></section></div>
    <section class="panel" style="margin-top:18px"><div class="panel-head"><b>Masukan saya</b><span class="tiny-count">${fb.length}</span></div>${fb.map(f => `<div class="task-row"><div><span class="chip">${esc(f.category)}</span><div class="task-meta" style="white-space:pre-wrap">${esc(f.message)}\n${fmt(f.created)}</div></div>${st(f.status)}</div>`).join('') || '<p class="empty">Belum ada masukan.</p>'}</section>`;
};

function render() {
  if (!U) return renderLogin();
  const allowed = NAV[U.role].map(n => n[0]); if (!allowed.includes(page)) page = 'dashboard';
  if (!['nodes', 'roads', 'sensors', 'levels', 'wilayah'].every(k => S[k].length)) {   // tunggu data dari Firestore
    root.innerHTML = '<p style="color:#fff;text-align:center;padding:60px;font-size:18px">Memuat data...</p>'; return;
  }
  const [bc, bh] = banner();
  root.innerHTML = `<div><div class="haze h1"></div><div class="haze h2"></div><div class="main-area"><header class="topnav"><a class="brand" href="#dashboard"><span class="logo">SB</span><span><b>SiagaBanjir</b><small>FLOOD RESPONSE</small></span></a>
  <nav class="top-menu">${NAV[U.role].map(n => `<a class="${page === n[0] ? 'active' : ''}" href="#${n[0]}">${n[1]}${badgeOf(n[0]) ? ` <span class="tiny-count">${badgeOf(n[0])}</span>` : ''}</a>`).join('')}</nav>
  <div class="top-actions"><span class="system-live"><i></i> Real-time</span><button class="btn small outline" id="soundToggle">🔔 Suara: ${soundOn ? 'aktif' : 'mati'}</button><div class="profile"><span class="avatar">${esc(U.name[0].toUpperCase())}</span><div><b>${esc(U.name)}</b><small>${U.role}</small></div></div><button class="btn small primary" id="logout">Keluar</button></div></header>
  <div class="vertical-social app-vert"><span>KETINTANG</span><span>SURABAYA</span><span>${esc((NAV[U.role].find(n => n[0] === page) || [page, page.toUpperCase()])[1].toUpperCase())}</span></div><main class="content"><div id="alertBanner" class="${bc}" role="alert">${bh}</div>${flashMsg ? `<div class="flash ${flashMsg[1]}">${esc(flashMsg[0])}</div>` : ''}${volNotice()}${P[page]()}<footer><span>© 2026 SiagaBanjir • Ketintang, Surabaya</span><span>Mendukung SDG 11 &amp; 13 • ${BUILD}</span></footer></main></div></div>`;
  document.body.className = 'app-shell ocean-app'; bind(); checkSiren();
}
let loginMode = 'beranda', seeded = true;
function renderLogin() {
  const reg = loginMode === 'daftar', form = loginMode === 'masuk' || reg;
  document.body.className = `login-screen ocean-login ${form ? 'form-page' : 'landing'}`;
  root.innerHTML = `<div class="haze h1"></div><div class="haze h2"></div>
  <div class="hero-frame">${oceanScene('lgfb')}
    <header class="hero-nav">
      <a class="hero-brand" href="#" data-mode="beranda"><span class="logo">SB</span><b>SiagaBanjir</b></a>
      <nav class="hero-links"><a href="#" data-mode="beranda" class="${!form ? 'on' : ''}">BERANDA</a>
        <span class="pill-switch"><a href="#" data-mode="daftar" class="${reg ? 'on' : ''}">DAFTAR</a><a href="#" data-mode="masuk" class="${loginMode === 'masuk' ? 'on' : ''}">MASUK</a></span>
      </nav>
    </header>
    <div class="vertical-social"><span>KETINTANG</span><span>SURABAYA</span><span>SDG 11 &amp; 13</span></div>
    ${!form ? `<div class="hero-title" id="tentang"><h1><span class="t-big">SIAGA</span><span class="t-thin">BANJIR</span></h1>
      <p>Peringatan dini bertahap, laporan warga, dan jalur evakuasi yang menghindari ruas tergenang.</p>
      <a class="round-btn" href="#" data-mode="masuk">MASUK<i>→</i></a></div>` : ''}
    ${form ? `<section class="login-card page open" id="masuk">
      <span class="kicker">${reg ? 'AKUN BARU' : 'SELAMAT DATANG'}</span>
      <h2>${reg ? 'Buat akun baru' : 'Masuk ke SiagaBanjir'}</h2>
      ${flashMsg ? `<div class="flash ${flashMsg[1]}">${esc(flashMsg[0])}</div>` : ''}
      <form id="authForm" class="login-form">
        ${reg ? `<div class="role-pick" role="radiogroup" aria-label="Pilih peran">
          <label class="role-card"><input type="radio" name="role" value="Warga" checked><span class="rc-body"><b>🏠 Warga</b><small>Pantau banjir, lapor genangan, minta evakuasi.</small></span></label>
          <label class="role-card"><input type="radio" name="role" value="Relawan"><span class="rc-body"><b>🦺 Relawan</b><small>Bantu evakuasi &amp; posko. Perlu persetujuan Admin.</small></span></label></div>` : ''}
        ${reg ? '<label>Nama lengkap<input name="name" required maxlength="80" autocomplete="name"></label>' : ''}
        <label>Username<input name="username" required ${reg ? 'pattern="[a-z0-9_]{3,30}"' : ''} autocomplete="username"></label>
        <label>Kata sandi<input type="password" name="password" required minlength="6" autocomplete="${reg ? 'new-password' : 'current-password'}"></label>
        ${reg ? `<fieldset class="role-fields" data-for="Warga"><label>Lokasi rumah (titik terdekat)<select name="home" required><option value="">— pilih —</option>${homeOptions().map(o => `<option value="${o.id}">${esc(o.name)} — zona ${esc(o.zone || '-')}</option>`).join('')}</select></label></fieldset>
        <fieldset class="role-fields" data-for="Relawan" disabled hidden>${volFields()}<div class="demo-hint" style="margin:0 0 12px">Akun relawan aktif setelah disetujui Admin. Sampai saat itu kamu masuk sebagai Warga.</div></fieldset>` : ''}
        <button class="btn primary" id="authBtn">${reg ? 'Buat akun Warga →' : 'Masuk ke dashboard →'}</button>
      </form>
      <p class="muted" style="margin-top:14px">${reg ? 'Sudah punya akun?' : 'Belum punya akun?'} <a class="text-link" href="#" data-mode="${reg ? 'masuk' : 'daftar'}">${reg ? 'Masuk' : 'Daftar'}</a></p>
    </section>` : ''}
  </div><p class="login-credit">© 2026 SiagaBanjir • Pemantauan banjir Ketintang, Surabaya</p>`;
  document.querySelectorAll('[data-mode]').forEach(a => a.onclick = e => { e.preventDefault(); loginMode = a.dataset.mode; flashMsg = null; renderLogin(); });
  document.querySelectorAll('input[name=role]').forEach(r => r.onchange = () => { const v = $('input[name=role]:checked').value;
    document.querySelectorAll('.role-fields').forEach(fs => { const on = fs.dataset.for === v; fs.disabled = !on; fs.hidden = !on; });
    $('#authBtn').textContent = v === 'Relawan' ? 'Kirim pendaftaran relawan →' : 'Buat akun Warga →'; });
  $('#authForm')?.addEventListener('submit', async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    try { if (reg) { const vol = f.role === 'Relawan', c = await createUserWithEmailAndPassword(auth, email(f.username), f.password);
        // Akun selalu dibuat sebagai Warga; pendaftar relawan diberi status 'pending' sampai disetujui Admin.
        await setDoc(doc(db, 'users', c.user.uid), { username: f.username, name: f.name.trim(), role: 'Warga', ...(vol ? { home_node: null, ...volData(f) } : { home_node: f.home }) });
        flash(vol ? 'Pendaftaran relawan terkirim. Menunggu persetujuan Admin.' : 'Akun berhasil dibuat.'); }
      else await signInWithEmailAndPassword(auth, email(f.username), f.password); }
    catch (err) { flash(err.code === 'auth/email-already-in-use' ? 'Username sudah dipakai.' : 'Username atau kata sandi salah / pendaftaran gagal.', 'error'); } });
}
function bind() {
  $('#logout').onclick = () => signOut(auth);
  $('#soundToggle').onclick = () => { soundOn = !soundOn; localStorage.setItem('sbSound', soundOn ? '1' : '0'); if (soundOn) siren(1); render(); };
  const on = (sel, ev, fn) => document.querySelectorAll(sel).forEach(el => el['on' + ev] = e => fn(el, e));
  on('.road-hit', 'click', el => isStaff() ? setRoad(el.dataset.road, !S.roads.find(r => r.id === el.dataset.road).flooded) : alert(el.dataset.name + ': ' + (el.classList.contains('closed') ? 'Tergenang / ditutup' : 'Aman dilalui')));
  on('.switch', 'click', el => setRoad(el.dataset.road, !S.roads.find(r => r.id === el.dataset.road).flooded));
  on('[data-act=undo]', 'click', undoRoad);
  on('[data-verify]', 'click', el => updateDoc(doc(db, 'reports', el.dataset.verify), { status: 'Terverifikasi' }));
  on('[data-take]', 'click', el => takeTask(el.dataset.take)); on('[data-done]', 'click', el => completeTask(el.dataset.done));
  on('[data-sens]', 'submit', (el, e) => { e.preventDefault(); updateSensor(+el.dataset.sens, +el.querySelector('input').value); });
  on('[data-occ]', 'submit', (el, e) => { e.preventDefault(); updateDoc(doc(db, 'wilayah', el.dataset.occ), { occupants: +el.occ.value }); });
  on('[data-logi]', 'change', el => updateDoc(doc(db, 'logistics', el.dataset.logi), { avail: +el.value }));
  on('[data-logdel]', 'click', el => deleteDoc(doc(db, 'logistics', el.dataset.logdel)));
  on('[data-logadd]', 'submit', (el, e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(el)), pid = el.dataset.logadd;
    addDoc(collection(db, 'logistics'), { posko: pid, item: f.item.trim(), needed: +f.needed, avail: 0, seq: S.logistics.filter(x => x.posko === pid).length + 1 }); });
  const hs = $('#homeSel'); if (hs) hs.onchange = async () => { await updateDoc(doc(db, 'users', U.uid), { home_node: hs.value }); U.home_node = hs.value; render(); };
  const af = $('#applyForm'); if (af) af.onsubmit = async e => { e.preventDefault(); await updateDoc(doc(db, 'users', U.uid), volData(Object.fromEntries(new FormData(af)))); flash('Pendaftaran relawan terkirim. Menunggu persetujuan Admin.'); };
  const setVol = (id, d, m) => updateDoc(doc(db, 'users', id), d).then(() => flash(m)).catch(() => flash('Gagal memperbarui pengguna.', 'error'));
  on('[data-approve]', 'click', el => setVol(el.dataset.approve, { role: 'Relawan', volunteer_status: 'approved', approved_at: Date.now(), approved_by: U.uid }, 'Relawan disetujui.'));
  on('[data-reject]', 'click', el => setVol(el.dataset.reject, { volunteer_status: 'rejected' }, 'Pendaftaran ditolak.'));
  on('[data-revoke]', 'click', el => confirm('Cabut status relawan akun ini?') && setVol(el.dataset.revoke, { role: 'Warga', volunteer_status: 'rejected' }, 'Status relawan dicabut.'));
  on('[data-reqver]', 'click', el => { const [t, id] = el.dataset.reqver.split(':'); updateDoc(doc(db, t === 'e' ? 'evac' : 'reports', id), { verify_requested: true, verify_requested_at: Date.now() }).then(() => flash('Permintaan verifikasi dikirim ke Admin.')).catch(() => flash('Gagal mengirim permintaan.', 'error')); });
  on('[data-verev]', 'click', el => updateDoc(doc(db, 'evac', el.dataset.verev), { verified: true, verified_at: Date.now(), verified_by: U.uid }));
  const ff = $('#fbForm'); if (ff) ff.onsubmit = async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(ff));
    try { await addDoc(collection(db, 'feedback'), { uid: U.uid, name: U.name, role: U.role, category: f.category, message: f.message.trim(), status: 'Baru', created: Date.now() }); flash('Terima kasih! Masukanmu sudah dikirim ke Admin.'); }
    catch (err) { flash('Gagal mengirim masukan.', 'error'); } };
  on('[data-fbdone]', 'click', el => updateDoc(doc(db, 'feedback', el.dataset.fbdone), { status: 'Ditangani' }));
  const rf = $('#repForm'); if (rf) rf.onsubmit = async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(rf)), road = S.roads.find(r => r.id === f.road);
    await addDoc(collection(db, 'reports'), { uid: U.uid, road_id: f.road, area: road.name, depth: +f.depth, description: f.desc.trim(), house: f.house.trim(), status: 'Menunggu verifikasi', task_status: 'Menunggu', created: Date.now() }); flash('Laporan terkirim.'); };
  const ef = $('#evForm'); if (ef) ef.onsubmit = e => { e.preventDefault(); const f = Object.fromEntries(new FormData(ef)); if (!/^[A-Za-z0-9\/\- .]{1,30}$/.test(f.house)) return flash('Nomor rumah tidak valid.', 'error'); enqueueEvac(f.node, +f.people, f.note.trim(), f.house.trim()); };
  const fr = $('#findRoute'); if (fr) fr.onclick = () => { const r = findRoute($('#rs').value, $('#re').value), box = $('#routeResult'), layer = $('#routeLayer');
    if (!r.ok) { box.innerHTML = `<b>Rute tidak ditemukan</b><br>${esc(r.msg)}`; layer.innerHTML = ''; return; }
    box.innerHTML = `<b>Rute aman ditemukan</b><br>${r.nodes.map(n => esc(n.name)).join(' → ')}<br>Jalan: ${r.roads.map(esc).join(', ')}<br>Jarak: <b>${r.distance}</b> unit.`;
    layer.innerHTML = `<polyline class="route-line" points="${r.nodes.map(n => n.x + ',' + n.y).join(' ')}"/>`; };
}
window.addEventListener('hashchange', () => { page = location.hash.slice(1) || 'dashboard'; render(); });

/* ---------- data awal ke Firestore ---------- */
async function seedAll() {
  try { flash('Membuat data demo...');
    for (const u of SEED.USERS) { const c = await createUserWithEmailAndPassword(auth, email(u.username), u.password).catch(async e => { if (e.code === 'auth/email-already-in-use') return signInWithEmailAndPassword(auth, email(u.username), u.password); throw e; });
      await setDoc(doc(db, 'users', c.user.uid), { username: u.username, name: u.name, role: u.role, home_node: u.home_node || null }); }
    // saat ini masuk sebagai admin (akun terakhir)
    const b = writeBatch(db), set = (c, id, d) => b.set(doc(db, c, String(id)), d);
    SEED.NODES.forEach(n => set('nodes', n.id, n)); SEED.ROADS.forEach(r => set('roads', r.id, r)); SEED.SENSORS.forEach(s => set('sensors', s.id, s));
    Object.entries(SEED.LEVELS).forEach(([k, list]) => set('levels', k, { list })); SEED.WILAYAH.forEach(w => set('wilayah', w.id, w));
    SEED.LOGISTICS.forEach((l, i) => set('logistics', 'l' + (i + 1), l)); await b.commit();
    await setDoc(doc(db, 'meta', 'seeded'), { at: Date.now() }); await signOut(auth); flash('Data demo siap. Silakan masuk (admin / admin123).');
  } catch (e) { console.error(e); flash('Gagal mengisi data: ' + e.message, 'error'); }
}

/* ---------- sesi + listener real-time ---------- */
let userUnsub = null, attachedRole = null;
function listen() {   // pasang ulang listener koleksi sesuai peran
  unsubs.forEach(f => f()); unsubs = [];
  COLS.forEach(c => {
    const ref = (c === 'evac' && U.role === 'Warga') ? query(collection(db, c), where('uid', '==', U.uid)) : collection(db, c);   // warga hanya membaca permintaan miliknya
    unsubs.push(onSnapshot(ref, qs => { S[c] = qs.docs.map(d => ({ id: d.id, ...d.data() })); render(); }, e => console.warn(c, e.code)));
  });
  unsubs.push(onSnapshot(U.role === 'Admin' ? collection(db, 'feedback') : query(collection(db, 'feedback'), where('uid', '==', U.uid)), qs => { S.feedback = qs.docs.map(d => ({ id: d.id, ...d.data() })); render(); }, e => console.warn('feedback', e.code)));
  if (U.role === 'Admin') unsubs.push(onSnapshot(collection(db, 'users'), qs => { S.users = qs.docs.map(d => ({ id: d.id, ...d.data() })); render(); }, e => console.warn('users', e.code)));
}
onAuthStateChanged(auth, user => {
  unsubs.forEach(f => f()); unsubs = []; if (userUnsub) userUnsub(); userUnsub = null; attachedRole = null; S.users = []; S.feedback = [];
  if (!user) { U = null; render(); return; }
  // Dokumen profil dipantau langsung: peran berubah (mis. disetujui jadi Relawan) tanpa perlu keluar-masuk.
  userUnsub = onSnapshot(doc(db, 'users', user.uid), snap => {
    if (!snap.exists()) { U = null; return; }
    const prev = U && U.role; if (!U) page = location.hash.slice(1) || 'dashboard';
    U = { uid: user.uid, ...snap.data() };
    if (attachedRole !== U.role) { attachedRole = U.role; listen(); if (prev === 'Warga' && U.role === 'Relawan') flash('Selamat! Pendaftaran relawanmu disetujui.'); }
    else render();
  }, e => console.warn('users/me', e.code));
});
getDoc(doc(db, 'meta', 'seeded')).then(d => { seeded = d.exists(); if (!U) renderLogin(); }).catch(() => { seeded = false; if (!U) renderLogin(); });
renderLogin();
