// 관리자 쓰기: x-admin-key 헤더가 Vercel 환경변수 ADMIN_KEY와 같을 때만 제품을 추가·삭제해요.
const crypto = require('crypto');
const { configured, load, save } = require('./_store');
const CATS = ['클렌징', '토너·패드', '앰플·세럼', '크림', '선케어', '색조'];
const GROUPS = ['제형·기타', '식물·자연 유래', '보습', '장벽', '보존·안정', '진정', '향·알레르기', '주름·탄력', '각질·피지', '자외선차단', '미백·톤', '항산화'];
const str = (v, max = 200) => typeof v === 'string' && v.trim() && v.length <= max;
function authed(req) {
  const want = process.env.ADMIN_KEY || ''; const got = String(req.headers['x-admin-key'] || '');
  if (!want || got.length !== want.length) return false;
  return crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want));
}
function cleanProduct(p) {
  if (!p || typeof p !== 'object') return 'product missing';
  if (!/^[a-z0-9][a-z0-9-]{2,79}$/.test(p.id || '')) return 'id 형식(영문 소문자·숫자·하이픈)';
  for (const k of ['brand', 'name', 'texture', 'tag']) if (!str(p[k], 80)) return k + ' 필요';
  if (!CATS.includes(p.cat)) return 'cat 값';
  if (!Array.isArray(p.inci) || !p.inci.length || p.inci.length > 150 || !p.inci.every(x => str(x, 200))) return 'inci 목록';
  if (!Array.isArray(p.ing) || p.ing.length !== p.inci.length || !p.ing.every(x => /^[a-z0-9-]{1,90}$/.test(x))) return 'ing 매핑';
  return { id: p.id, brand: p.brand.trim(), company: str(p.company, 80) ? p.company.trim() : p.brand.trim(), name: p.name.trim(), cat: p.cat, texture: p.texture.trim(),
    price: Math.max(0, Math.round(+p.price || 0)), vol: str(p.vol, 30) ? p.vol.trim() : '', tag: p.tag.trim(), pop: Math.max(0, Math.round(+p.pop || 3000)),
    src: str(p.src, 300) && /^https:\/\//.test(p.src) ? p.src.trim() : '', checked: new Date().toISOString().slice(0, 10), inci: p.inci.map(x => x.trim()), ing: p.ing, server: true };
}
function cleanIng(i) {
  if (!i || !/^x-[a-z0-9-]{1,90}$/.test(i.id || '')) return null;
  if (!str(i.ko, 80) || !Array.isArray(i.inci) || !i.inci.length || !i.inci.every(x => str(x, 200))) return null;
  return { id: i.id, ko: i.ko.trim(), inci: i.inci.map(x => x.trim()), group: GROUPS.includes(i.group) ? i.group : '제형·기타', role: str(i.role, 60) ? i.role.trim() : '', desc: '', good: '', caution: '', tags: [], tier: 'B', concepts: [], server: true };
}
async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let s = ''; for await (const c of req) { s += c; if (s.length > 200000) throw new Error('too big'); }
  return JSON.parse(s || '{}');
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    return res.status(200).json({ configured: configured(), adminKey: !!process.env.ADMIN_KEY, authed: authed(req) });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!configured()) return res.status(503).json({ error: '서버 DB가 아직 연결되지 않았어요' });
  if (!process.env.ADMIN_KEY) return res.status(503).json({ error: 'ADMIN_KEY 환경변수가 없어요' });
  if (!authed(req)) return res.status(401).json({ error: '관리자 키가 맞지 않아요' });
  let b; try { b = await body(req); } catch (e) { return res.status(400).json({ error: 'body' }); }
  try {
    const cat = await load();
    if (b.action === 'add') {
      const p = cleanProduct(b.product); if (typeof p === 'string') return res.status(400).json({ error: p });
      if (cat.products.some(x => x.id === p.id)) return res.status(409).json({ error: '이미 있는 제품 id예요' });
      if (cat.products.length >= 2000) return res.status(400).json({ error: '제품 수 한도' });
      const known = new Set(cat.ingredients.map(x => x.id));
      for (const raw of (Array.isArray(b.ingredients) ? b.ingredients : []).slice(0, 150)) {
        const i = cleanIng(raw); if (!i) return res.status(400).json({ error: '새 성분 형식: ' + (raw && raw.id) });
        if (!known.has(i.id)) { cat.ingredients.push(i); known.add(i.id); }
      }
      cat.products.push(p); cat.log.push({ at: new Date().toISOString(), action: 'add', id: p.id });
      await save(cat); return res.status(200).json({ ok: true, product: p, count: cat.products.length });
    }
    if (b.action === 'remove') {
      const n = cat.products.length; cat.products = cat.products.filter(x => x.id !== b.id);
      if (cat.products.length === n) return res.status(404).json({ error: '서버에 없는 제품이에요' });
      const used = new Set(cat.products.flatMap(p => p.ing)); cat.ingredients = cat.ingredients.filter(i => used.has(i.id));
      cat.log.push({ at: new Date().toISOString(), action: 'remove', id: b.id });
      await save(cat); return res.status(200).json({ ok: true, count: cat.products.length });
    }
    return res.status(400).json({ error: 'action' });
  } catch (e) { return res.status(502).json({ error: 'DB 오류: ' + e.message }); }
};
