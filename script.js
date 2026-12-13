/* =====================================================================
   WEEKEND CLUB – script.js
   Gemeinsame Daten über Firebase Firestore (kostenloser Spark-Tarif).
   Solange FIREBASE_CONFIG = null ist, läuft die Seite im Demo-Modus
   (Daten nur auf diesem Gerät). Einrichtung: siehe Anleitung im Chat.

   Firestore-Regeln (Firebase → Firestore → Regeln):
   rules_version = '2';
   service cloud.firestore { match /databases/{db}/documents {
     match /{col}/{doc} {
       allow read, write: if col in ['members','bucket','plans','todos','ideas','memories','activities'];
     } } }
   ===================================================================== */
const FIREBASE_CONFIG = {

  apiKey: "AIzaSyBOPZFq-O-BMA_356MaqpXNvVaTip7L1Hs",

  authDomain: "bucket-71a95.firebaseapp.com",

  projectId: "bucket-71a95",

  storageBucket: "bucket-71a95.firebasestorage.app",

  messagingSenderId: "338833016861",

  appId: "1:338833016861:web:7f0cc5af56943cea6f9ef4"

};

/* Beispiel:
const FIREBASE_CONFIG = {
  apiKey: "...", authDomain: "...firebaseapp.com", projectId: "...",
  storageBucket: "...", messagingSenderId: "...", appId: "..."
};
*/

const FB_VER = '10.12.2';
const COLS = ['members', 'bucket', 'plans', 'todos', 'ideas', 'memories', 'activities'];
const DAYS = [
  { k: 'fr', n: 'Freitag', e: '🍻', o: 0 },
  { k: 'sa', n: 'Samstag', e: '🔥', o: 1 },
  { k: 'so', n: 'Sonntag', e: '🌤️', o: 2 },
];
const DEFAULT_ACTS = ['🛹 Skaten gehen', '🍕 Pizza selber backen', '🎳 Bowling', '🏕️ Grillen im Park', '🎬 Filmabend mit Snacks', '🎮 Gaming-Turnier', '🚲 Fahrradtour', '🧗 Klettern gehen', '🏊 Baden am See', '🎤 Karaoke-Abend', '🎲 Brettspielabend', '🌅 Sonnenaufgang anschauen', '🍦 Eis-Tour durch die Stadt', '⚽ Kicken auf dem Bolzplatz', '🥾 Wanderung', '🎡 Kirmes / Freizeitpark', '🍳 Gemeinsamer Brunch', '🔦 Nachtwanderung', '🏓 Minigolf', '🛍️ Flohmarkt-Bummel', '📷 Foto-Rallye', '🍹 Cocktails mixen'];
const NAV = [['dashboard', '🏠', 'Start'], ['bucket', '🪣', 'Bucket'], ['weekend', '🎉', 'Weekend'], ['todo', '✅', 'To-dos'], ['ideas', '💡', 'Ideen'], ['random', '🎲', 'Würfeln'], ['memories', '📸', 'Fotos']];

/* ---------- Helfer ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const hue = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
const av = n => `<span class="av" style="--h:${hue(String(n))}" title="${esc(n)}">${esc([...String(n)][0]?.toUpperCase() || '?')}</span>`;
const who = n => n ? `<span class="chip">${av(n)}${esc(n)}</span>` : '';
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const fd = d => d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
const byDate = (a, b) => (b.createdAt || 0) - (a.createdAt || 0);
const slug = n => 'm_' + n.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-');
function ago(t) {
  if (!t) return '';
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'gerade eben';
  if (s < 3600) return `vor ${Math.floor(s / 60)} Min.`;
  if (s < 86400) return `vor ${Math.floor(s / 3600)} Std.`;
  return `vor ${Math.floor(s / 86400)} Tg.`;
}
function toast(m, bad) {
  const t = $('#toast');
  t.textContent = m; t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', 3200);
}
const safe = async f => { try { return await f(); } catch (e) { console.error(e); toast('Fehler: ' + (e.message || e), 1); } };

/* ---------- Zustand & Datenschicht ---------- */
let fb = null, db = null, demo = false, me = localStorage.getItem('wc_name') || '';
const state = Object.fromEntries(COLS.map(c => [c, []]));
const loaded = new Set();
const ui = { bucket: 'all', todo: 'all', ideas: 'top', pick: null, rolling: false };
const ready = () => !fb || loaded.size >= COLS.length;

async function initData() {
  if (FIREBASE_CONFIG) {
    try {
      const base = `https://www.gstatic.com/firebasejs/${FB_VER}/`;
      const [{ initializeApp }, F] = await Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-firestore.js')]);
      db = F.getFirestore(initializeApp(FIREBASE_CONFIG)); fb = F;
      COLS.forEach(c => F.onSnapshot(F.collection(db, c),
        s => { state[c] = s.docs.map(d => ({ id: d.id, ...d.data() })); loaded.add(c); render(); },
        e => { loaded.add(c); toast('Datenbank-Fehler: ' + e.message, 1); render(); }));
      return;
    } catch (e) { console.error(e); toast('Firebase konnte nicht geladen werden – Demo-Modus aktiv.', 1); }
  }
  demo = true;
  COLS.forEach(c => { try { state[c] = JSON.parse(localStorage.getItem('wc_' + c) || '[]'); } catch { state[c] = []; } });
}
function save(c) {
  try { localStorage.setItem('wc_' + c, JSON.stringify(state[c])); }
  catch { throw new Error('Speicher voll – ist das Foto zu groß?'); }
}
const col = c => fb.collection(db, c), ref = (c, id) => fb.doc(db, c, id);
async function dbAdd(c, d) {
  d = { ...d, by: me, createdAt: Date.now() };
  if (fb) return fb.addDoc(col(c), d);
  d.id = uid(); state[c].push(d);
  try { save(c); } catch (e) { state[c].pop(); throw e; }
  render();
}
async function dbSet(c, id, d) {
  if (fb) return fb.updateDoc(ref(c, id), d);
  Object.assign(state[c].find(x => x.id === id) || {}, d); save(c); render();
}
async function dbPut(c, id, d) {
  if (fb) return fb.setDoc(ref(c, id), d, { merge: true });
  const o = state[c].find(x => x.id === id);
  o ? Object.assign(o, d) : state[c].push({ id, ...d }); save(c); render();
}
async function dbDel(c, id) {
  if (fb) return fb.deleteDoc(ref(c, id));
  state[c] = state[c].filter(x => x.id !== id); save(c); render();
}
async function dbArr(c, id, f, v, on) {
  if (fb) return fb.updateDoc(ref(c, id), { [f]: on ? fb.arrayUnion(v) : fb.arrayRemove(v) });
  const o = state[c].find(x => x.id === id), a = new Set(o[f] || []);
  on ? a.add(v) : a.delete(v); o[f] = [...a]; save(c); render();
}
const find = (c, id) => state[c].find(x => x.id === id);
const registerMe = () => safe(() => dbPut('members', slug(me), { name: me }));

/* ---------- Dialoge & Formulare ---------- */
function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; m.dataset.lock = ''; }
$('#modal').addEventListener('mousedown', e => { if (e.target.id === 'modal' && !e.currentTarget.dataset.lock) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').dataset.lock) closeModal(); });

function openForm(title, fields, init, onOk, o = {}) {
  const m = $('#modal'); m.hidden = false; m.dataset.lock = o.lock ? '1' : '';
  const inp = f => {
    const v = init[f.name] ?? '', a = `name="${f.name}" ${f.max ? `maxlength="${f.max}"` : ''}`;
    if (f.type === 'textarea') return `<textarea ${a} rows="3">${esc(v)}</textarea>`;
    if (f.type === 'select') {
      const op = f.opts.slice();
      if (v && !op.some(x => x[0] === v)) op.push([v, v]);
      return `<select ${a}>${op.map(([k, l]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    }
    if (f.type === 'file') return `<input type="file" name="${f.name}" accept="image/*">`;
    return `<input type="${f.type || 'text'}" value="${esc(v)}" ${a} autocomplete="off">`;
  };
  m.innerHTML = `<form class="sheet" novalidate><h3>${esc(title)}</h3>
    ${fields.map(f => `<label>${esc(f.label)}${f.req ? ' *' : ''}${inp(f)}</label>`).join('')}
    <p class="err" role="alert"></p>
    <div class="row">${o.lock ? '' : '<button type="button" class="btn ghost" data-a="close">Abbrechen</button>'}<button class="btn">${o.ok || 'Speichern'}</button></div></form>`;
  const fm = $('form', m), er = $('.err', fm);
  fm.querySelector('input,textarea,select')?.focus();
  fm.onsubmit = async e => {
    e.preventDefault();
    const d = {};
    for (const f of fields) {
      const el = fm.elements[f.name];
      if (f.type === 'file') { d[f.name] = el.files[0] || null; continue; }
      const v = el.value.trim();
      if (f.req && !v) return er.textContent = `„${f.label}“ darf nicht leer sein.`;
      if (f.max && v.length > f.max) return er.textContent = `„${f.label}“ ist zu lang (max. ${f.max} Zeichen).`;
      d[f.name] = v;
    }
    const msg = o.check?.(d); if (msg) return er.textContent = msg;
    const btn = $('.row .btn:last-child', fm); btn.disabled = true; er.textContent = '';
    try { await onOk(d); closeModal(); }
    catch (x) { er.textContent = x.message || 'Speichern fehlgeschlagen.'; btn.disabled = false; }
  };
}

function compress(file, max = 900, q = .72) {
  return new Promise((res, rej) => {
    if (!file.type.startsWith('image/')) return rej(new Error('Bitte eine Bilddatei wählen.'));
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const out = c.toDataURL('image/jpeg', q);
      out.length > 900000 ? rej(new Error('Foto ist zu groß, bitte ein kleineres wählen.')) : res(out);
    };
    img.onerror = () => rej(new Error('Dieses Bildformat wird nicht unterstützt (z. B. HEIC).'));
    img.src = url;
  });
}

const FIELDS = {
  bucket: () => [{ name: 'title', label: 'Was wollen wir erleben?', req: 1, max: 80 }, { name: 'note', label: 'Details', type: 'textarea', max: 300 }],
  plans: () => [{ name: 'day', label: 'Tag', type: 'select', opts: DAYS.map(d => [d.k, d.n]) }, { name: 'title', label: 'Titel', req: 1, max: 60 }, { name: 'time', label: 'Uhrzeit', type: 'time' }, { name: 'place', label: 'Ort', max: 80 }, { name: 'desc', label: 'Beschreibung', type: 'textarea', max: 300 }],
  todos: () => [{ name: 'title', label: 'Aufgabe', req: 1, max: 80 }, { name: 'assignee', label: 'Zuständig', type: 'select', opts: [['', 'Alle / noch offen'], ...state.members.map(m => [m.name, m.name])] }],
  ideas: () => [{ name: 'title', label: 'Deine Idee', req: 1, max: 70 }, { name: 'text', label: 'Mehr dazu', type: 'textarea', max: 300 }],
  memories: edit => [{ name: 'title', label: 'Titel', req: 1, max: 60 }, { name: 'date', label: 'Wann war das?', type: 'date' }, { name: 'text', label: 'Erinnerung', type: 'textarea', max: 500 }, ...(edit ? [] : [{ name: 'photo', label: 'Foto (optional)', type: 'file' }])],
  activities: () => [{ name: 'title', label: 'Aktivität', req: 1, max: 60 }],
};
const TITLES = { bucket: 'Bucketlist-Eintrag', plans: 'Aktivität', todos: 'Aufgabe', ideas: 'Idee', memories: 'Erinnerung', activities: 'Eigene Aktivität' };
const DEF = () => ({ bucket: { done: false }, todos: { done: false }, ideas: { likes: [] }, plans: { going: [me] }, memories: {}, activities: {} });

function openCol(c, id, pre = {}) {
  const o = id ? find(c, id) : null;
  if (id && !o) return;
  const init = o || { ...pre };
  if (c === 'memories' && !o) init.date = today();
  openForm((o ? 'Bearbeiten: ' : 'Neu: ') + TITLES[c], FIELDS[c](!!o), init, async d => {
    if ('photo' in d) d.photo ? d.photo = await compress(d.photo) : delete d.photo;
    if (o) await dbSet(c, id, d); else await dbAdd(c, { ...DEF()[c], ...d });
    toast(o ? 'Gespeichert ✔' : 'Hinzugefügt ✔');
  });
}
function askName(first) {
  openForm(first ? 'Willkommen im WEEKEND CLUB 🎉' : 'Name ändern', [{ name: 'nick', label: 'Wie heißt du?', req: 1, max: 20 }], { nick: me },
    async d => { me = d.nick; localStorage.setItem('wc_name', me); await registerMe(); render(); },
    { lock: first, ok: "Los geht's", check: d => /[\p{L}\p{N}]/u.test(d.nick) ? '' : 'Bitte mindestens einen Buchstaben oder eine Zahl verwenden.' });
}

/* ---------- Aktionen (Klick-Delegation) ---------- */
const ACT = {
  close: closeModal,
  me: () => askName(false),
  add: d => openCol(d.c, null, d.day ? { day: d.day } : {}),
  edit: d => openCol(d.c, d.id),
  del: d => confirm('Wirklich löschen?') && safe(() => dbDel(d.c, d.id)),
  done: d => { const o = find(d.c, d.id); if (o) safe(() => dbSet(d.c, d.id, { done: !o.done })); },
  like: d => { const o = find('ideas', d.id); if (o) safe(() => dbArr('ideas', d.id, 'likes', me, !(o.likes || []).includes(me))); },
  join: d => { const o = find('plans', d.id); if (o) safe(() => dbArr('plans', d.id, 'going', me, !(o.going || []).includes(me))); },
  filter: d => { ui[d.k] = d.v; render(); },
  clear: () => confirm('Alle Aktivitäten dieses Wochenendes löschen?') && safe(async () => { await Promise.all(state.plans.map(p => dbDel('plans', p.id))); toast('Wochenende geleert'); }),
  tobucket: () => openCol('bucket', null, { title: ui.pick }),
  toplan: () => openCol('plans', null, { title: ui.pick, day: 'sa' }),
  photo: d => {
    const o = find('memories', d.id); if (!o?.photo?.startsWith('data:image/')) return;
    const m = $('#modal'); m.hidden = false;
    m.innerHTML = `<div class="sheet lb"><img src="${esc(o.photo)}" alt="${esc(o.title)}"><div class="row c"><button class="btn ghost" data-a="close">Schließen</button></div></div>`;
  },
  roll() {
    const p = pool(); if (!p.length || ui.rolling) return;
    ui.rolling = true; $('#dice')?.classList.add('shake');
    let n = 0;
    const t = setInterval(() => {
      const out = $('#rollText'); if (out) out.textContent = p[Math.random() * p.length | 0];
      if (++n >= 12) {
        clearInterval(t);
        let f; do { f = p[Math.random() * p.length | 0]; } while (p.length > 1 && f === ui.pick);
        ui.pick = f; ui.rolling = false; render();
      }
    }, 70);
  },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b) ACT[b.dataset.a]?.(b.dataset, b);
});

/* ---------- Ansichten ---------- */
const empty = (i, t) => `<div class="empty"><div>${i}</div>${t}</div>`;
const head = (t, sub, btn = '') => `<div class="head"><div><h2>${t}</h2>${sub ? `<p class="mut">${sub}</p>` : ''}</div>${btn}</div>`;
const addBtn = (c, l) => `<button class="btn" data-a="add" data-c="${c}">＋ ${l}</button>`;
const tools = (c, id) => `<span class="tools"><button class="ib" data-a="edit" data-c="${c}" data-id="${id}" aria-label="Bearbeiten" title="Bearbeiten">✏️</button><button class="ib" data-a="del" data-c="${c}" data-id="${id}" aria-label="Löschen" title="Löschen">🗑️</button></span>`;
const chk = (c, o) => `<button class="chk ${o.done ? 'on' : ''}" data-a="done" data-c="${c}" data-id="${o.id}" aria-label="Erledigt umschalten" aria-pressed="${!!o.done}">${o.done ? '✓' : ''}</button>`;
const bar = p => `<div class="bar"><i style="width:${p}%"></i></div>`;
const chips = (k, opts) => `<div class="chips">${opts.map(([v, l]) => `<button class="pill ${ui[k] === v ? 'on' : ''}" data-a="filter" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const pool = () => [...DEFAULT_ACTS, ...state.activities.map(a => a.title)];

function weekendDates() {
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const dow = t.getDay(), off = dow === 5 ? 0 : dow === 6 ? -1 : dow === 0 ? -2 : 5 - dow;
  const fr = new Date(t); fr.setDate(t.getDate() + off);
  return { off, dates: DAYS.map(d => { const x = new Date(fr); x.setDate(fr.getDate() + d.o); return x; }) };
}

function vDash() {
  const h = new Date().getHours(), g = h < 5 ? 'Na, noch wach' : h < 11 ? 'Guten Morgen' : h < 18 ? 'Hey' : 'Guten Abend';
  const { off, dates } = weekendDates();
  const cd = off > 0 ? `Noch <b>${off}</b> ${off === 1 ? 'Tag' : 'Tage'} bis zum Wochenende` : 'Das Wochenende läuft – holt alles raus! 🎉';
  const open = state.todos.filter(t => !t.done).sort((a, b) => ((b.assignee === me) - (a.assignee === me)) || byDate(a, b));
  const bd = state.bucket.filter(x => x.done).length;
  const feed = [
    ...state.bucket.map(o => ['🪣', o, 'zur Bucketlist', 'bucket']), ...state.plans.map(o => ['🎉', o, 'ins Wochenende', 'weekend']),
    ...state.todos.map(o => ['✅', o, 'zu den To-dos', 'todo']), ...state.ideas.map(o => ['💡', o, 'ins Ideen-Board', 'ideas']),
    ...state.memories.map(o => ['📸', o, 'zu den Erinnerungen', 'memories']),
  ].filter(x => x[1].createdAt).sort((a, b) => b[1].createdAt - a[1].createdAt).slice(0, 7);
  const ideas = [...state.ideas].sort(byDate).slice(0, 3);
  return `<section class="card hero"><h1>${g}, ${esc(me)}! 👋</h1>
      <p>${new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p><p class="mt">${cd}</p></section>
    <div class="stats"><div class="stat"><b>${state.members.length}</b>Freunde</div><div class="stat"><b>${bd}/${state.bucket.length}</b>Bucketlist</div>
      <div class="stat"><b>${open.length}</b>offene To-dos</div><div class="stat"><b>${state.ideas.length}</b>Ideen</div></div>
    <div class="grid g2">
      <section class="card"><div class="between"><h3>🎉 Dieses Wochenende</h3><a class="pill" href="#weekend">Alle</a></div><p class="mut">${fd(dates[0])} – ${fd(dates[2])}</p>
        <div class="mini">${DAYS.map((d, i) => { const l = state.plans.filter(p => p.day === d.k).sort((a, b) => (a.time || '99').localeCompare(b.time || '99')); return `<a href="#weekend"><b>${d.e} ${d.n.slice(0, 2)}</b><small>${l.length ? esc((l[0].time ? l[0].time + ' ' : '') + l[0].title) : 'frei'}</small>${l.length > 1 ? `<small>+${l.length - 1} weitere</small>` : ''}</a>`; }).join('')}</div></section>
      <section class="card"><div class="between"><h3>✅ Offene Aufgaben</h3><a class="pill" href="#todo">Alle</a></div>
        ${open.slice(0, 5).map(t => `<div class="item">${chk('todos', t)}<div class="grow"><b>${esc(t.title)}</b><div class="meta">${t.assignee ? who(t.assignee) : '<span class="mut">für alle</span>'}</div></div></div>`).join('') || empty('🙌', 'Alles erledigt!')}</section>
      <section class="card"><div class="between"><h3>💡 Neueste Ideen</h3><a class="pill" href="#ideas">Alle</a></div>
        ${ideas.map(i => `<div class="item"><div class="grow"><b>${esc(i.title)}</b><div class="meta">${who(i.by)}<span>❤️ ${(i.likes || []).length}</span></div></div></div>`).join('') || empty('💡', 'Noch keine Ideen')}</section>
      <section class="card"><h3>⚡ Neueste Aktivitäten</h3>
        ${feed.map(([i, o, t, r]) => `<a class="item" href="#${r}"><span>${i}</span><div class="grow"><b>${esc(o.title)}</b><div class="mut">${esc(o.by || '?')} ${t} · ${ago(o.createdAt)}</div></div></a>`).join('') || empty('👀', 'Noch ist nichts passiert')}</section>
    </div>`;
}

function vBucket() {
  const all = state.bucket, dn = all.filter(x => x.done).length, p = pct(dn, all.length);
  const l = all.filter(x => ui.bucket === 'all' || (ui.bucket === 'done') === !!x.done).sort((a, b) => (!!a.done - !!b.done) || byDate(a, b));
  return head('🪣 Bucketlist', 'Das wollen wir unbedingt mal machen', addBtn('bucket', 'Eintrag')) +
    `<div class="card"><div class="between"><b>${dn} von ${all.length} erledigt</b><span class="mut">${p}%</span></div>${bar(p)}</div>` +
    chips('bucket', [['all', 'Alle'], ['open', 'Offen'], ['done', 'Erledigt']]) +
    (l.map(o => `<div class="item ${o.done ? 'done' : ''}">${chk('bucket', o)}<div class="grow"><b>${esc(o.title)}</b>${o.note ? `<p class="mut">${esc(o.note)}</p>` : ''}<div class="meta">${who(o.by)}<span class="mut">${ago(o.createdAt)}</span></div></div>${tools('bucket', o.id)}</div>`).join('') || empty('🪣', 'Hier ist noch nichts – trag den ersten Traum ein!'));
}

function planHtml(p) {
  const g = p.going || [], on = g.includes(me);
  return `<div class="item col"><div class="between"><b>${p.time ? `<span class="time">${esc(p.time)}</span> ` : ''}${esc(p.title)}</b>${tools('plans', p.id)}</div>
    ${p.place ? `<p class="mut">📍 ${esc(p.place)}</p>` : ''}${p.desc ? `<p>${esc(p.desc)}</p>` : ''}
    <div class="between"><div class="avs">${g.map(n => av(n)).join('') || '<span class="mut">Noch niemand dabei</span>'}</div>
    <button class="pill ${on ? 'on' : ''}" data-a="join" data-id="${p.id}">${on ? '✔ Dabei' : 'Ich bin dabei'}</button></div>
    <div class="mut">${g.length ? g.length + ' dabei · ' : ''}erstellt von ${esc(p.by || '?')}</div></div>`;
}
function vWeekend() {
  const { dates } = weekendDates();
  return head('🎉 Wochenende', `${fd(dates[0])} – ${fd(dates[2])}`, state.plans.length ? '<button class="btn ghost" data-a="clear">Wochenende leeren</button>' : '') +
    `<div class="grid g3">${DAYS.map((d, i) => {
      const l = state.plans.filter(p => p.day === d.k).sort((a, b) => (a.time || '99').localeCompare(b.time || '99') || byDate(a, b));
      return `<section class="card day d${i}"><div class="between"><h3>${d.e} ${d.n}</h3><span class="mut">${fd(dates[i])}</span></div>
        ${l.map(planHtml).join('') || '<p class="mut mt">Noch nichts geplant.</p>'}
        <button class="btn ghost full mt" data-a="add" data-c="plans" data-day="${d.k}">＋ Aktivität</button></section>`;
    }).join('')}</div>`;
}

function vTodo() {
  const all = state.todos, dn = all.filter(x => x.done).length, p = pct(dn, all.length);
  const l = all.filter(x => ui.todo === 'all' || (ui.todo === 'mine' ? x.assignee === me : !x.done)).sort((a, b) => (!!a.done - !!b.done) || byDate(a, b));
  return head('✅ To-dos', 'Wer macht was?', addBtn('todos', 'Aufgabe')) +
    `<div class="card"><div class="between"><b>Fortschritt: ${dn} von ${all.length} erledigt</b><span class="mut">${p}%</span></div>${bar(p)}</div>` +
    chips('todo', [['all', 'Alle'], ['mine', 'Meine'], ['open', 'Offen']]) +
    (l.map(o => `<div class="item ${o.done ? 'done' : ''}">${chk('todos', o)}<div class="grow"><b>${esc(o.title)}</b><div class="meta">${o.assignee ? '👉 ' + who(o.assignee) : '<span class="mut">👉 für alle</span>'}<span class="mut">von ${esc(o.by || '?')}</span></div></div>${tools('todos', o.id)}</div>`).join('') || empty('✅', 'Keine Aufgaben in dieser Ansicht.'));
}

function vIdeas() {
  const l = [...state.ideas].sort(ui.ideas === 'top' ? (a, b) => (b.likes || []).length - (a.likes || []).length || byDate(a, b) : byDate);
  return head('💡 Ideen-Board', 'Spontane Ideen – die besten bekommen die meisten Herzen', addBtn('ideas', 'Idee')) +
    chips('ideas', [['top', '🔥 Beliebt'], ['new', '🆕 Neu']]) +
    (l.length ? `<div class="grid g2">${l.map(o => { const n = (o.likes || []).length, on = (o.likes || []).includes(me); return `<article class="card idea"><div class="between"><b>${esc(o.title)}</b>${tools('ideas', o.id)}</div>${o.text ? `<p>${esc(o.text)}</p>` : ''}
      <div class="between mt"><button class="like ${on ? 'on' : ''}" data-a="like" data-id="${o.id}" aria-pressed="${on}">${on ? '❤️' : '🤍'} ${n}</button><span class="meta">${who(o.by)}<span class="mut">${ago(o.createdAt)}</span></span></div></article>`; }).join('')}</div>` : empty('💡', 'Noch keine Ideen – du bist dran!'));
}

function vRandom() {
  return head('🎲 Zufallsgenerator', 'Keine Ahnung, was wir machen sollen? Würfeln!') +
    `<div class="card dicebox"><div class="dice" id="dice">🎲</div><h2 id="rollText">${esc(ui.pick || 'Bereit?')}</h2>
      <button class="btn big" data-a="roll">${ui.pick ? 'Nochmal würfeln' : 'Würfeln!'}</button>
      ${ui.pick ? '<div class="row c"><button class="pill" data-a="tobucket">🪣 Auf die Bucketlist</button><button class="pill" data-a="toplan">🎉 Ins Wochenende</button></div>' : ''}</div>
    <div class="card"><div class="between"><b>Im Topf (${pool().length})</b><button class="pill" data-a="add" data-c="activities">＋ Eigene Idee</button></div>
      <div class="chips wrap mt">${DEFAULT_ACTS.map(t => `<span class="tag">${esc(t)}</span>`).join('')}${state.activities.map(a => `<span class="tag mine">${esc(a.title)}<button data-a="del" data-c="activities" data-id="${a.id}" aria-label="Entfernen">✕</button></span>`).join('')}</div></div>`;
}

function vMem() {
  const l = [...state.memories].sort((a, b) => (b.date || '').localeCompare(a.date || '') || byDate(a, b));
  return head('📸 Erinnerungen', 'Unsere besten Momente', addBtn('memories', 'Erinnerung')) +
    (l.length ? `<div class="grid g3">${l.map(o => `<article class="card">${o.photo?.startsWith('data:image/') ? `<img class="ph" src="${esc(o.photo)}" alt="${esc(o.title)}" data-a="photo" data-id="${o.id}" loading="lazy">` : ''}
      <div class="between"><b>${esc(o.title)}</b>${tools('memories', o.id)}</div>
      ${o.date ? `<p class="mut">${new Date(o.date + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}</p>` : ''}
      ${o.text ? `<p>${esc(o.text)}</p>` : ''}<div class="meta">${who(o.by)}</div></article>`).join('')}</div>` : empty('📸', 'Noch keine Erinnerungen – lade das erste Foto hoch!'));
}

/* ---------- Rendering & Start ---------- */
const VIEWS = { dashboard: vDash, bucket: vBucket, weekend: vWeekend, todo: vTodo, ideas: vIdeas, random: vRandom, memories: vMem };
let cur = '';
function render() {
  const r = location.hash.slice(1), v = VIEWS[r] ? r : 'dashboard', el = $('#view');
  $('#nav').innerHTML = NAV.map(([k, i, l]) => `<a href="#${k}" class="${k === v ? 'on' : ''}" ${k === v ? 'aria-current="page"' : ''}><span class="ic">${i}</span>${l}</a>`).join('');
  $('#me').innerHTML = me ? `${av(me)}<span>${esc(me)}</span>` : '';
  const banner = demo ? '<div class="banner">🧪 <b>Demo-Modus:</b> Daten bleiben nur auf diesem Gerät. Für gemeinsame Daten Firebase in <code>script.js</code> eintragen.</div>' : '';
  el.innerHTML = !me ? '' : !ready() ? '<div class="empty"><div>⏳</div>Lade Daten …</div>' : banner + VIEWS[v]();
  if (v !== cur) { cur = v; el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter'); window.scrollTo(0, 0); }
}
window.addEventListener('hashchange', render);
(async () => {
  await initData();
  if (me) registerMe(); else askName(true);
  render();
})();
