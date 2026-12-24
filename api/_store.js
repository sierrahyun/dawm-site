// 다움 서버 DB: Vercel에 연결한 Upstash Redis(REST)에 "정적 데이터 이후 추가된 제품·성분"을 저장해요.
// 연결 전에는 configured=false 로 응답하고, 사이트는 정적 JSON만으로 그대로 동작해요.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const KEY = 'dawm:catalog:v1';
const configured = () => !!(URL_ && TOKEN);
async function cmd(args) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 5000);
  try {
    const r = await fetch(URL_, { method: 'POST', signal: ctrl.signal, headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    const j = await r.json();
    if (!r.ok || j.error) throw new Error(j.error || ('db ' + r.status));
    return j.result;
  } finally { clearTimeout(t); }
}
const EMPTY = () => ({ products: [], ingredients: [], log: [], updatedAt: null });
async function load() {
  if (!configured()) return EMPTY();
  const raw = await cmd(['GET', KEY]);
  if (!raw) return EMPTY();
  try { return Object.assign(EMPTY(), JSON.parse(raw)); } catch (e) { return EMPTY(); }
}
async function save(cat) {
  cat.updatedAt = new Date().toISOString();
  cat.log = (cat.log || []).slice(-200);
  await cmd(['SET', KEY, JSON.stringify(cat)]);
  return cat;
}
module.exports = { configured, load, save };
