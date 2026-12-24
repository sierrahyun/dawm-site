/* ================= ADMIN · 서버 DB 관리 (#admin) =================
   제품 전성분을 붙여 넣으면 다움 성분 DB에 자동 매핑하고, 새 성분만 국문 이름을 채워 서버 DB에 등록해요.
   쓰기는 Vercel 환경변수 ADMIN_KEY와 같은 관리자 키가 있을 때만 돼요. */
const ADM = { rows: null, form: null, status: null };
const ADM_CATS = ['클렌징', '토너·패드', '앰플·세럼', '크림', '선케어', '색조'];
const ADM_GROUPS = ['제형·기타', '식물·자연 유래', '보습', '장벽', '보존·안정', '진정', '향·알레르기', '주름·탄력', '각질·피지', '자외선차단', '미백·톤', '항산화'];
const admSlug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const admKey = () => { try { return sessionStorage.getItem('dawm.adminKey') || ''; } catch (e) { return ''; } };
function admGuessGroup(inci) {
  const l = inci.toLowerCase();
  if (/extract|ferment| water$/.test(l)) return ['식물·자연 유래', '식물 추출 성분'];
  if (/oil|butter|wax/.test(l)) return ['장벽', '식물 오일·왁스'];
  if (/^ci \d/.test(l)) return ['제형·기타', '색조 안료'];
  if (/methicone|siloxane|silane|silsesquioxane/.test(l)) return ['제형·기타', '실리콘(발림성·피막)'];
  if (/copolymer|crosspolymer|polyacrylate|cellulose|gum/.test(l)) return ['제형·기타', '제형 고분자(점증·피막)'];
  if (/benzoate|phenoxyethanol|paraben|sorbate/.test(l)) return ['보존·안정', '보존제'];
  if (/citric|citrate|hydroxide|tromethamine|edta|phytate/.test(l)) return ['보존·안정', 'pH·안정화'];
  if (/betaine|glucoside|isethionate|taurate|glycinate|glutamate|sulfate|cocoate/.test(l)) return ['제형·기타', '세정 성분(계면활성제)'];
  return ['제형·기타', '에몰리언트(발림성)'];
}
function admParse(text) {
  // 쉼표로 나누되 "1,2-Hexanediol"처럼 숫자 사이 쉼표는 유지
  return String(text || '').replace(/\n/g, ', ').split(/,(?!\d)/).map(s => s.replace(/\s+/g, ' ').replace(/\s*\(.*?\)\s*$/, '').replace(/\.$/, '').trim()).filter(Boolean);
}
async function admStatus() {
  try { const r = await fetch('api/admin', { headers: { 'x-admin-key': admKey() } }); ADM.status = r.ok ? await r.json() : { configured: false, offline: true }; }
  catch (e) { ADM.status = { configured: false, offline: true }; }
  const el = $('#admstat'); if (el) el.innerHTML = admStatusHTML();
}
function admStatusHTML() {
  const s = ADM.status;
  if (!s) return '<span class="muted">서버 상태 확인 중…</span>';
  if (s.offline) return '<span class="tag">오프라인</span> <span class="muted">이 주소에는 서버 기능이 없어요. 배포된 사이트(dawm-site.vercel.app/#admin)에서 열어 주세요.</span>';
  const parts = [s.configured ? '<span class="tag gold">서버 DB 연결됨</span>' : '<span class="tag">서버 DB 미연결</span>',
    s.adminKey ? (s.authed ? '<span class="tag gold">관리자 키 확인됨</span>' : '<span class="tag">관리자 키 필요</span>') : '<span class="tag">ADMIN_KEY 미설정</span>'];
  return parts.join(' ') + ` <span class="muted small">정적 데이터 ${D.prod.filter(p => !p.server).length}개 + 서버 추가 ${D.prod.filter(p => p.server).length}개</span>`;
}
route('admin', v => {
  const f = ADM.form || { cat: '앰플·세럼' };
  const serverList = D.prod.filter(p => p.server);
  v.innerHTML = `<section class="blk"><div class="wrap adm">
    <div class="serif" style="font-size:18px;color:var(--accent2)">Admin</div><h1 class="h1">다움 DB 관리</h1>
    <p id="admstat" style="margin:6px 0 18px">${admStatusHTML()}</p>
    ${ADM.status && !ADM.status.offline && (!ADM.status.configured || !ADM.status.adminKey) ? `<div class="card adm-help"><b>서버 DB 연결하기 (한 번만)</b><ol>
      <li>Vercel 대시보드 → dawm-site 프로젝트 → <b>Storage</b> → <b>Create Database</b> → <b>Upstash for Redis</b>(무료) 선택 → 프로젝트에 연결</li>
      <li>Settings → <b>Environment Variables</b>에 <code>ADMIN_KEY</code>를 추가 (나만 아는 긴 문자열)</li>
      <li>Deployments에서 최신 배포를 <b>Redeploy</b> → 이 페이지를 새로고침</li></ol></div>` : ''}
    <div class="card" style="margin-bottom:18px"><label class="field" style="margin:0"><span>관리자 키</span>
      <div style="display:flex;gap:8px"><input class="input" id="admkey" type="password" autocomplete="off" value="${esc(admKey())}" placeholder="ADMIN_KEY 값" style="flex:1"><button class="btn" data-act="admkey">확인</button></div></label></div>
    <form class="card" data-form="admparse" novalidate>
      <h2 class="h2" style="margin-top:0">제품 추가</h2>
      <div class="adm-grid">
        <label class="field"><span>브랜드</span><input class="input" name="brand" required value="${esc(f.brand || '')}" placeholder="예: 라운드랩"></label>
        <label class="field"><span>회사</span><input class="input" name="company" value="${esc(f.company || '')}" placeholder="예: 서린컴퍼니"></label>
        <label class="field adm-wide"><span>제품명</span><input class="input" name="name" required value="${esc(f.name || '')}" placeholder="예: 1025 독도 로션"></label>
        <label class="field"><span>카테고리</span><select class="input" name="cat">${ADM_CATS.map(c => `<option${c === f.cat ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
        <label class="field"><span>제형</span><input class="input" name="texture" required value="${esc(f.texture || '')}" placeholder="예: 로션, 세럼, 폼"></label>
        <label class="field"><span>가격(원, 참고가)</span><input class="input" name="price" inputmode="numeric" value="${esc(f.price || '')}" placeholder="18000"></label>
        <label class="field"><span>용량</span><input class="input" name="vol" value="${esc(f.vol || '')}" placeholder="200ml"></label>
        <label class="field adm-wide"><span>전성분 출처 URL</span><input class="input" name="src" value="${esc(f.src || '')}" placeholder="https://skinsort.com/products/…"></label>
        <label class="field"><span>제품 id (영문)</span><input class="input" name="id" value="${esc(f.id || '')}" placeholder="비우면 출처 URL로 자동"></label>
        <label class="field"><span>검색 태그</span><input class="input" name="tag" value="${esc(f.tag || '')}" placeholder="비우면 제품명으로 자동"></label>
      </div>
      <label class="field"><span>전성분 (쉼표로 구분, 표기된 순서 그대로)</span><textarea class="input" name="inci" rows="6" style="height:auto;padding:14px 16px" placeholder="Water, Glycerin, Butylene Glycol, …">${esc(f.inci || '')}</textarea></label>
      <button class="btn dark">성분 분석</button>
    </form>
    <div id="admres">${ADM.rows ? admResultHTML() : ''}</div>
    <h2 class="h2">서버에 추가된 제품 <span class="muted small">${serverList.length}개</span></h2>
    ${serverList.length ? `<div class="adm-list">${serverList.map(p => `<div class="card adm-item"><a href="#product-${esc(p.id)}"><span class="muted small">${esc(p.brand)} · ${esc(p.cat)}</span><br><b>${esc(p.name)}</b></a><button class="btn" data-act="admdel" data-id="${esc(p.id)}">삭제</button></div>`).join('')}</div>` : '<p class="muted">아직 없어요. 위에서 첫 제품을 등록해 보세요.</p>'}
  </div></section>`;
  if (!ADM.status) admStatus();
});
function admResultHTML() {
  const rows = ADM.rows, unknown = rows.filter(r => !r.id).length;
  const ids = rows.map(r => r.id || r.newId);
  const codes = ['DRNT', 'OSPW', 'DSNT', 'ORPT'];
  const sc = codes.map(c => { const a = analyze(ids.filter(x => D.ingById[x]), c, { noPersonal: true }); return `<span class="tag">${c} ${a.score}점</span>`; }).join(' ');
  return `<div class="card" style="margin-top:18px">
    <h2 class="h2" style="margin-top:0">분석 결과 <span class="muted small">${rows.length}개 성분 · 새 성분 ${unknown}개</span></h2>
    <p class="muted small" style="margin:0 0 12px">기존 성분은 다움 성분사전에 자동 연결돼요. 새 성분만 국문 이름과 분류를 확인해 주세요. 점수 미리보기(새 성분 제외): ${sc}</p>
    <div class="adm-rows">${rows.map((r, i) => r.id
      ? `<div class="adm-row ok"><span class="n">${i + 1}</span><span class="inci">${esc(r.inci)}</span><span>${esc(D.ingById[r.id].ko)} <span class="muted small">${esc(D.ingById[r.id].group)}</span></span></div>`
      : `<div class="adm-row new"><span class="n">${i + 1}</span><span class="inci">${esc(r.inci)} <span class="tag gold">새 성분</span></span>
          <span class="adm-new"><input class="input" data-i="${i}" data-k="ko" value="${esc(r.ko || '')}" placeholder="국문 표기"><select class="input" data-i="${i}" data-k="group">${ADM_GROUPS.map(g => `<option${g === r.group ? ' selected' : ''}>${g}</option>`).join('')}</select><input class="input" data-i="${i}" data-k="role" value="${esc(r.role || '')}" placeholder="역할"></span></div>`).join('')}</div>
    <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap"><button class="btn dark" data-act="admsave">서버 DB에 등록</button><button class="btn" data-act="admclear">비우기</button></div>
    <p class="err" id="admerr" role="alert"></p></div>`;
}
FORMS.admparse = (f, fd) => {
  const o = Object.fromEntries(fd.entries());
  ADM.form = o;
  const list = admParse(o.inci);
  if (!o.brand || !o.name || !o.texture) { toast('브랜드, 제품명, 제형을 채워 주세요'); return; }
  if (list.length < 3) { toast('전성분을 쉼표로 구분해 붙여 넣어 주세요'); return; }
  ADM.rows = list.map(inci => {
    const id = D.ingByInci[inci.toLowerCase()];
    if (id) return { inci, id };
    const [group, role] = admGuessGroup(inci);
    return { inci, newId: 'x-' + admSlug(inci), ko: '', group, role };
  });
  $('#admres').innerHTML = admResultHTML();
  $('#admres').scrollIntoView({ behavior: 'smooth', block: 'start' });
};
document.addEventListener('input', e => {
  const t = e.target; if (!ADM.rows || t.dataset.i === undefined || !t.dataset.k) return;
  ADM.rows[+t.dataset.i][t.dataset.k] = t.value;
});
act('admkey', () => { const k = $('#admkey').value.trim(); try { sessionStorage.setItem('dawm.adminKey', k); } catch (e) { } ADM.status = null; admStatus(); toast('관리자 키를 확인하고 있어요'); });
act('admclear', () => { ADM.rows = null; ADM.form = null; render(); });
act('admsave', async a => {
  const f = ADM.form, rows = ADM.rows, err = $('#admerr');
  const missing = rows.filter(r => !r.id && !String(r.ko || '').trim());
  if (missing.length) { err.textContent = `새 성분 ${missing.length}개의 국문 표기를 채워 주세요.`; return; }
  const id = admSlug(f.id) || admSlug((f.src || '').split('/').filter(Boolean).slice(-2).join('-')) || admSlug(f.name);
  if (!/^[a-z0-9][a-z0-9-]{2,79}$/.test(id)) { err.textContent = '제품 id를 영문으로 적어 주세요.'; return; }
  if (D.prodById[id]) { err.textContent = '이미 있는 제품 id예요: ' + id; return; }
  const product = { id, brand: f.brand, company: f.company || f.brand, name: f.name, cat: f.cat, texture: f.texture, price: +String(f.price || '0').replace(/\D/g, '') || 0, vol: f.vol || '',
    tag: (f.tag || f.name).replace(/\s+/g, ''), pop: 3000, src: f.src || '', inci: rows.map(r => r.inci), ing: rows.map(r => r.id || r.newId) };
  const seen = new Set(); const ingredients = rows.filter(r => !r.id && !seen.has(r.newId) && seen.add(r.newId))
    .map(r => ({ id: r.newId, ko: r.ko.trim(), inci: [r.inci], group: r.group, role: r.role || '' }));
  a.disabled = true; err.textContent = '';
  try {
    const r = await fetch('api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-key': admKey() }, body: JSON.stringify({ action: 'add', product, ingredients }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || ('오류 ' + r.status));
    ingredients.forEach(i => { if (!D.ingById[i.id]) { const d = Object.assign({ desc: '', good: '', caution: '', tags: [], tier: 'B', concepts: [], server: true }, i); D.ing.push(d); D.ingById[d.id] = d; D.ingByInci[i.inci[0].toLowerCase()] = d.id; } });
    const p = j.product || Object.assign({ server: true }, product); D.prod.push(p); D.prodById[p.id] = p; D.prodByTag[p.tag] = p;
    ADM.rows = null; ADM.form = null; toast('서버 DB에 등록했어요'); go('product-' + p.id);
  } catch (e) { err.textContent = e.message; a.disabled = false; }
});
act('admdel', async a => {
  const id = a.dataset.id; if (!id) return;
  a.disabled = true;
  try {
    const r = await fetch('api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-key': admKey() }, body: JSON.stringify({ action: 'remove', id }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || ('오류 ' + r.status));
    D.prod = D.prod.filter(p => p.id !== id); delete D.prodById[id]; toast('삭제했어요'); render();
  } catch (e) { toast(e.message); a.disabled = false; }
});
