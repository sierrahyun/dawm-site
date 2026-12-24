/* 다움 DAWM — core: data, store, router, matching engine, helpers */
const D = { ing: [], prod: [], sc: null, com: null, con: [], conById: {}, ingById: {}, prodById: {}, prodByTag: {}, ingByInci: {} };
const QS = new URLSearchParams(location.search);
const NS = (QS.get('ns') || '').replace(/[^a-z0-9]/g, '');   // 발표용: ?ns=guest(로그아웃) / ?ns=demo(시연 계정)
const KEY = NS ? 'dawm.v1.' + NS : 'dawm.v1';
let mem = null; // in-memory fallback when storage is unavailable

const DEFAULT_STATE = () => ({
  user: null,               // {id,name,code,answers,diagnosedAt}
  shelf: [
    { pid: 'estra-hydro-soothing', when: 'AM·PM' },
    { pid: 'estra-theracne-toner', when: 'AM·PM' },
    { pid: 'estra-uv365-mineral', when: 'AM' },
    { pid: 'iope-retinol-expert', when: 'PM · 레티놀 데이' },
    { custom: true, name: '아젤리아 크림', brand: '여드름 연고 · 의약품', sub: '아젤라익애씨드 20%', ing: ['azelaic-acid'], cat: '의약품', when: 'AM·PM · 트러블·붉은 부위' },
    { pid: 'innisfree-nosebum-powder', when: '낮 수정' }
  ],
  drawer: [
    { custom: true, name: '인스타 광고 진정 앰플', brand: '브랜드 미상', ing: ['parfum', 'alcohol'], note: '바르고 이틀 뒤 볼이 붉게 올라옴', sus: ['parfum', 'alcohol'] },
    { pid: 'belif-aquabomb', note: '시원했지만 따가움', sus: ['essential-oils', 'limonene'] },
    { pid: 'physiogel-dmt-cream', note: '턱에 좁쌀', sus: ['coconut-oil'] }
  ],
  layout: [
    { id: 'naum', size: 'm' }, { id: 'tonight', size: 'm' }, { id: 'retinol', size: 'm' },
    { id: 'shelf', size: 'l' }, { id: 'drawer', size: 'm' },
    { id: 'diary', size: 'm' }, { id: 'condition', size: 'm' }, { id: 'guestbook', size: 'm' }
  ],
  retinolDays: [1, 4],      // 0=일 ... 6=토
  diary: [
    { d: '2026-11-19', t: '오늘 세안 후에 안 당겼다. 사소한 게 고마운 날.' },
    { d: '2026-11-18', t: '지윤이랑 늦게까지 통화. 웃다가 하루가 끝났다.' }
  ],
  condition: { '2026-11-18': '편안', '2026-11-19': '붉음' },
  neighbors: [
    { id: 'n1', name: '지윤', code: 'DSNT', since: '2026-10-02' },
    { id: 'n2', name: '하람', code: 'OSPT', since: '2026-10-21' },
    { id: 'n3', name: '도아', code: 'ORNW', since: '2026-11-08' }
  ],
  guestbook: [
    { from: '지윤', t: '신현아 저번에 추천해준 수딩크림 나도 정착했어 🌿', d: '2026-11-19' },
    { from: '하람', t: '방 분위기 너무 좋다! 선반 구경하고 감', d: '2026-11-17' }
  ],
  myMsgs: {},
  seen: {}
});

const S = {
  state: null,
  load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = mem; }
    try { this.state = raw ? Object.assign(DEFAULT_STATE(), JSON.parse(raw)) : DEFAULT_STATE(); }
    catch (e) { this.state = DEFAULT_STATE(); }
    // 연고 교체(아다팔렌 → 아젤리아) 이전 저장분 정리
    this.state.shelf = this.state.shelf.map(s => (s.custom && (s.ing || []).includes('adapalene') && s.name === '여드름 연고') ? DEFAULT_STATE().shelf[4] : s);
    if (NS === 'guest') this.state.user = null;
    if (NS === 'demo') { const c = (QS.get('code') || 'DRNT').toUpperCase(); if (!this.state.user || this.state.user.code !== c) this.state.user = { id: 'dawmtest', name: '신현', code: c, answers: null, diagnosedAt: Date.now() }; if (QS.get('fresh')) this.state.chat = []; }
  },
  save() {
    const raw = JSON.stringify(this.state);
    try { localStorage.setItem(KEY, raw); } catch (e) { mem = raw; }
  },
  reset() { this.state = DEFAULT_STATE(); this.save(); }
};
const st = () => S.state;
const me = () => S.state.user;
const myCode = () => (me() && me().code) || null;

/* ---------- helpers ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const won = n => n.toLocaleString('ko-KR') + '원';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const AXN = { O: '지성', D: '건성', S: '민감', R: '저항', P: '색소', N: '비색소', W: '주름·탄력', T: '탄탄' };
const codeWords = c => c ? c.split('').map(l => AXN[l]).join('·') : '';
const typeName = c => (D.sc && D.sc.names[c]) || '';

const CAT_COLOR = { '토너·패드': ['#EAF2F6', '#BFD6E2'], '앰플·세럼': ['#FBEBDD', '#E9C29A'], '크림': ['#F4EFE8', '#D8CBB8'], '선케어': ['#F3F6E6', '#CBD69A'], '색조': ['#F6E8E6', '#DDB3AA'], '의약품': ['#EEF0F5', '#B9C1D6'], '클렌징': ['#EEF5EF', '#BCD3BF'] };
function bottle(cat, tex, pid) {
  const c = CAT_COLOR[cat] || CAT_COLOR['크림'];
  let shape;
  if (tex === '틴트') shape = `<rect x="22" y="40" width="16" height="44" rx="5" fill="${c[1]}"/><rect x="23" y="12" width="14" height="30" rx="4" fill="#fff" opacity=".85"/>`;
  else if (tex === '패드') shape = `<rect x="4" y="46" width="52" height="38" rx="12" fill="${c[1]}"/><rect x="2" y="38" width="56" height="12" rx="6" fill="#fff" opacity=".85"/><ellipse cx="30" cy="38" rx="16" ry="3" fill="${c[1]}" opacity=".5"/>`;
  else if (tex === '폼' || cat === '선케어' && tex !== '세럼') shape = `<path d="M15 22h30l-3 54a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4z" fill="${c[1]}"/><rect x="22" y="78" width="16" height="8" rx="2" fill="#fff" opacity=".85"/><rect x="13" y="18" width="34" height="6" rx="2" fill="${c[1]}"/>`;
  else if (tex === '쿠션' || tex === '파우더') shape = `<rect x="8" y="58" width="44" height="26" rx="10" fill="${c[1]}"/><rect x="8" y="52" width="44" height="10" rx="5" fill="#fff" opacity=".7"/>`;
  else if (cat === '크림') shape = `<rect x="6" y="50" width="48" height="34" rx="9" fill="${c[1]}"/><rect x="4" y="42" width="52" height="12" rx="5" fill="#fff" opacity=".85"/>`;
  else if (cat === '앰플·세럼') shape = `<rect x="16" y="34" width="28" height="50" rx="7" fill="${c[1]}"/><rect x="24" y="18" width="12" height="18" rx="3" fill="#fff" opacity=".85"/><circle cx="30" cy="15" r="6" fill="#fff" opacity=".85"/>`;
  else if (cat === '의약품') shape = `<path d="M18 30h24v50a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4z" fill="${c[1]}"/><rect x="22" y="20" width="16" height="12" rx="2" fill="#fff" opacity=".85"/>`;
  else shape = `<rect x="14" y="28" width="32" height="56" rx="8" fill="${c[1]}"/><rect x="20" y="18" width="20" height="12" rx="3" fill="#fff" opacity=".85"/>`;
  return `<span class="pvis" ${pid ? `data-pid="${pid}"` : ''} style="background:${c[0]}"><svg viewBox="0 0 60 88" aria-hidden="true">${shape}</svg></span>`;
}
/* ---------- link preview images (Vercel /api/preview) ---------- */
const PV = { cache: {}, q: [], busy: 0 };
try { Object.assign(PV.cache, JSON.parse(sessionStorage.getItem('dawm.pv2') || '{}')); } catch (e) { }
const pageUrl = p => p.official || p.src;
function preview(pid) {
  const p = D.prodById[pid]; if (!p) return Promise.resolve(null);
  if (PV.cache[pid] !== undefined) return Promise.resolve(PV.cache[pid]);
  return new Promise(res => { PV.q.push([pid, res, 0]); pump(); });
}
/* 실패(차단·시간 초과)는 기억하지 않고 잠시 뒤 다시 시도해요. 성공한 응답만 이번 방문 동안 기억해요. */
function pump() {
  while (PV.busy < 2 && PV.q.length) {
    const [pid, res, tries] = PV.q.shift(); PV.busy++;
    fetch('api/preview?url=' + encodeURIComponent(pageUrl(D.prodById[pid]))).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(d => {
      PV.cache[pid] = d && d.image ? d : null; try { sessionStorage.setItem('dawm.pv2', JSON.stringify(PV.cache)); } catch (e) { }
      res(PV.cache[pid]);
    }, () => {
      if (tries < 2) setTimeout(() => { PV.q.push([pid, res, tries + 1]); pump(); }, 1500 * (tries + 1) + Math.random() * 800);
      else res(null);
    }).finally(() => { PV.busy--; pump(); });
  }
}
function hydrateImages(root) {
  (root.querySelectorAll ? root : document).querySelectorAll('[data-pid]:not([data-h])').forEach(el => {
    el.setAttribute('data-h', '1');
    preview(el.dataset.pid).then(d => {
      if (!d || !d.image) return;
      const im = new Image(); im.alt = ''; im.referrerPolicy = 'no-referrer'; im.loading = 'lazy'; im.decoding = 'async';
      im.onload = () => el.classList.add('has-img'); im.onerror = () => im.remove(); im.src = d.image; el.appendChild(im);
    });
  });
  (root.querySelectorAll ? root : document).querySelectorAll('[data-lp]:not([data-h])').forEach(el => {
    el.setAttribute('data-h', '1');
    preview(el.dataset.lp).then(d => {
      if (!d) { el.querySelector('.lpbody').innerHTML = '<span class="muted small">미리보기를 불러오지 못했어요. 링크로 바로 열 수 있어요.</span>'; return; }
      el.querySelector('.lpbody').innerHTML = `${d.image ? `<img src="${esc(d.image)}" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.remove()">` : ''}<span><b>${esc(d.title || '')}</b><br><span class="small muted">${esc(d.site)} · 페이지 미리보기</span></span>`;
    });
  });
}
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) hydrateImages(n); }))).observe(document.documentElement, { childList: true, subtree: true });
function img(name, fallback) {
  // background with optional photo (img/<name>.jpg) layered over a gradient fallback
  return `background-image:url('img/${name}.jpg'),${fallback}`;
}

/* ---------- data loading ---------- */
function mergeExtra(ing, prod, ex) {
  const iid = new Set(ing.map(i => i.id)), inc = new Set(ing.flatMap(i => i.inci.map(x => x.toLowerCase()))), pid = new Set(prod.map(p => p.id));
  (ex.ingredients || []).forEach(i => { if (i && i.id && !iid.has(i.id) && !i.inci.some(x => inc.has(x.toLowerCase()))) { ing.push(i); iid.add(i.id); } });
  (ex.products || []).forEach(p => { if (p && p.id && !pid.has(p.id) && Array.isArray(p.ing) && p.ing.every(x => iid.has(x))) { prod.push(p); pid.add(p.id); } });
}
async function loadData() {
  const get = p => fetch(p).then(r => { if (!r.ok) throw new Error(p); return r.json(); });
  // 서버 DB(추가된 제품·성분)는 기다리지 않아도 되게: 2.5초 안에 못 오면 정적 데이터만 써요
  const extra = (async () => { try { const c = new AbortController(); const t = setTimeout(() => c.abort(), 2500); const r = await fetch('api/catalog', { signal: c.signal, cache: 'no-cache' }); clearTimeout(t); return r.ok ? await r.json() : null; } catch (e) { return null; } })();
  const [ing, prod, sc, com, con, ex] = await Promise.all([get('data/ingredients.json'), get('data/products.json'), get('data/skincode.json'), get('data/community.json'), get('data/concepts.json'), extra]);
  if (ex && Array.isArray(ex.products)) mergeExtra(ing, prod, ex);
  D.server = ex ? { configured: !!ex.configured, count: (ex.products || []).length, updatedAt: ex.updatedAt || null } : { configured: false, count: 0 };
  Object.assign(D, { ing, prod, sc, com, con });
  con.forEach(c => D.conById[c.id] = c);
  ing.forEach(i => { D.ingById[i.id] = i; i.inci.forEach(x => D.ingByInci[x.toLowerCase()] = i.id); });
  prod.forEach(p => { D.prodById[p.id] = p; D.prodByTag[p.tag] = p; });
}

/* ---------- skin code ---------- */
function scoreQuiz(answers) {
  const sums = {};
  D.sc.questions.forEach((q, i) => { sums[q.axis] = (sums[q.axis] || 0) + (answers[i] || 0); });
  const code = D.sc.axes.map(a => (sums[a.key] >= 6 ? a.hi : a.lo)).join('');
  return { code, sums };
}

/* ---------- matching engine ----------
   score = 60 + Σ position-weighted (+ good axis match, − caution axis match) − personal suspects  (0~100) */
function itemIngs(item) {
  if (item.pid) return D.prodById[item.pid] ? D.prodById[item.pid].ing : [];
  return item.ing || [];
}
function suspects() {
  const s = new Set();
  (st().drawer || []).forEach(d => (d.sus || []).forEach(x => s.add(x)));
  return s;
}
const BASE_ING = new Set(['water', 'glycerin', 'bg', 'propanediol', 'dpg', 'hexanediol', 'caprylic-tg', 'rose-water', 'fatty-acids', 'mannitol', 'tocopherol', 'squalane', 'betaine', 'honey', 'caprylic-acid', 'hydrogenated-polyisobutene']);
function analyze(ingIds, code, opts = {}) {
  const letters = code ? code.split('') : [];
  const sus = opts.noPersonal ? new Set() : (me() ? suspects() : new Set());
  let score = 60; const good = [], warn = [], personal = [];
  const seen = new Set();
  ingIds.forEach((id, idx) => {
    if (seen.has(id)) return; seen.add(id);
    const ing = D.ingById[id]; if (!ing) return;
    const w = idx < 5 ? 1 : idx < 15 ? 0.6 : 0.35;
    const g = letters.filter(l => ing.good.includes(l));
    const c = letters.filter(l => ing.caution.includes(l));
    const filler = ['제형·기타', '보존·안정'].includes(ing.group);
    if (c.length) { score -= 7 * w * c.length; warn.push({ ing, axes: c }); }
    else if (g.length && !filler) { score += 5 * w * g.length; if (!BASE_ING.has(id)) good.push({ ing, axes: g }); }
    if (sus.has(id)) { score -= 12; personal.push(ing); }
  });
  const taste = [];
  const T = !opts.noPersonal && me() && me().taste;
  if (T && opts.prod && code === myCode()) tasteAdj(opts.prod, ingIds, T).forEach(t => { score += t.d; taste.push(t); });
  score = Math.max(5, Math.min(98, Math.round(score)));
  return { score, good, warn, personal, taste };
}
/* 취향(사용감·향·제형) — 진단 뒤 선택으로 입력. '상관없음'이면 점수에 영향 없음 */
const TEX_GROUP = { '워터': 'light', '토너': 'light', '미스트': 'light', '젤': 'light', '패드': 'light', '에센스': 'light', '젤크림': 'mid', '세럼': 'mid', '로션': 'mid', '크림': 'rich', '밤': 'rich', '오일': 'rich' };
const TASTE_Q = [
  { k: 'tex', q: '어떤 제형에 손이 가요?', a: [['light', '가볍고 묽은 제형', '워터 · 젤 · 에센스'], ['mid', '적당한 제형', '로션 · 세럼 · 젤크림'], ['rich', '쫀쫀하고 리치한 제형', '크림 · 밤 · 오일'], ['any', '상관없어요', '']] },
  { k: 'scent', q: '향은 어떤 게 좋아요?', a: [['none', '향이 없는 게 좋아요', '무향'], ['mild', '은은한 향은 괜찮아요', ''], ['like', '향이 있는 게 좋아요', ''], ['any', '상관없어요', '']] },
  { k: 'sticky', q: '바르고 난 뒤 끈적임은 어때요?', a: [['hate', '끈적이는 건 싫어요', '산뜻한 마무리'], ['ok', '조금은 괜찮아요', ''], ['any', '상관없어요', '']] },
];
const tasteLabel = (k, v) => { const q = TASTE_Q.find(x => x.k === k), a = q && q.a.find(x => x[0] === v); return a ? a[1] : ''; };
function tasteAdj(p, ids, T) {
  const out = [], g = TEX_GROUP[p.texture];
  if (g && T.tex && T.tex !== 'any') {
    if (g === T.tex) out.push({ d: 4, t: `${p.texture} 제형이라 취향에 맞아요`, ok: true });
    else if ((g === 'light' && T.tex === 'rich') || (g === 'rich' && T.tex === 'light')) out.push({ d: -5, t: `${p.texture} 제형은 선호 제형과 달라요`, ok: false });
  }
  const frag = ids.some(id => id === 'parfum' || id === 'essential-oils' || (D.ingById[id] && D.ingById[id].tags.includes('allergen')));
  if (T.scent === 'none') out.push(frag ? { d: -6, t: '향 성분이 있어요 (무향 선호)', ok: false } : { d: 3, t: '무향이라 취향에 맞아요', ok: true });
  else if (T.scent === 'like' && frag) out.push({ d: 2, t: '향이 있는 제품이에요', ok: true });
  if (T.sticky === 'hate') {
    if (p.texture === '밤' || p.texture === '오일') out.push({ d: -5, t: '끈적임이 남을 수 있어요', ok: false });
    else if (g === 'light') out.push({ d: 2, t: '산뜻하게 마무리돼요', ok: true });
  }
  return out;
}
const tasteHTML = a => a && a.taste && a.taste.length ? `<div style="margin-top:4px"><b>내 취향</b> · ${a.taste.map(t => `<span style="color:${t.ok ? 'inherit' : 'var(--warn)'}">${esc(t.t)}</span>`).join(', ')}</div>` : '';
const productScore = (p, code) => analyze(p.ing, code, { prod: p }).score;
const scClass = s => s >= 75 ? 'sc-hi' : s >= 55 ? 'sc-mid' : 'sc-lo';

/* parse a pasted ingredient list (Korean or INCI) into ingredient ids */
function parseIngredients(text) {
  const parts = text.split(/[,\n·]/).map(s => s.trim()).filter(Boolean);
  const ids = [], unknown = [];
  const koIndex = {};
  D.ing.forEach(i => { koIndex[i.ko.replace(/\s/g, '')] = i.id; i.ko.split(/[·()]/).forEach(k => { const kk = k.replace(/\s/g, ''); if (kk.length > 1 && !koIndex[kk]) koIndex[kk] = i.id; }); });
  parts.forEach(p => {
    const k = p.replace(/\s/g, '').replace(/\d+(\.\d+)?%$/, '');
    const id = D.ingByInci[p.toLowerCase()] || koIndex[k];
    if (id) ids.push(id); else unknown.push(p);
  });
  return { ids, unknown };
}

/* ---------- schedule ---------- */
function isRetinolDay(d = new Date()) { return (st().retinolDays || []).includes(d.getDay()); }
function hasOnShelf(pred) { return st().shelf.some(s => itemIngs(s).some(pred)); }
function ointment() { return st().shelf.find(s => s.cat === '의약품'); }

/* ---------- router ---------- */
const routes = {};
function route(name, fn) { routes[name] = fn; }
function go(name) { if (location.hash === '#' + name) render(); else location.hash = name; }
function current() { return (location.hash || '#home').slice(1) || 'home'; }
