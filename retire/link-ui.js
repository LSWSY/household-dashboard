/* 은퇴 로드맵 — '실적 연결' 탭: 가계부 계좌·카테고리를 시뮬레이터 항목에 연결하고 연도별 실적을 보여 준다.
   매핑은 구글 드라이브 'retire_mapping' 파일에 저장. 가계부 데이터(config·balances·history·지출내역·월 가계부)는 읽기만 한다. */
(function(root){
'use strict';
const A = root.RetireActuals;
const MAP_KEY = 'retire_mapping';
let saved = null;          // 드라이브에 저장된 매핑
let draft = null;          // 화면에서 고치는 중인 매핑
let data = null;           // 가계부 데이터 묶음
const esc = s => String(s==null?'':s).replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const man = v => v==null ? '—' : Math.round(v).toLocaleString('ko-KR');
const pctTxt = v => v==null ? '—' : (v*100).toFixed(1)+'%';
const opts = (obj, sel) => Object.entries(obj).map(([k,l])=>`<option value="${esc(k)}" ${k===sel?'selected':''}>${esc(l)}</option>`).join('');

async function loadData(){
  const years = new Set();
  for(const k of Object.keys(driveFileIndex)){ const m = k.match(/^(expenses|ledger)_(\d{4})$/); if(m) years.add(+m[2]); }
  const d = { config, balances, history, expenses:{}, ledgers:{} };
  for(const y of years){ d.expenses[y] = await getExpenses(y); d.ledgers[y] = await getLedger(y); }
  return d;
}
async function render(pane, ctx){
  pane.innerHTML = '<div class="card"><div class="cap">가계부 데이터를 불러오는 중…</div></div>';
  if(!saved){ saved = await sget(MAP_KEY, { accounts:{}, categories:{}, bigTx:{} }); }
  saved = Object.assign({ accounts:{}, categories:{}, bigTx:{} }, saved);
  if(!draft) draft = JSON.parse(JSON.stringify(saved));
  data = await loadData();
  draw(pane, ctx);
}
function draw(pane, ctx){
  const { P, SIM, lab } = ctx;
  const res = A.compute(data, draft, { today: todayISO(), infl: P.infl });
  const m = res.mapping, dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const tag = g => g ? '<span class="lk-tag" title="이름으로 자동 추정한 값 — 확인 후 저장하세요">추정</span>' : '';
  const accRows = [['asset', config.assets], ['liability', config.liabilities]].flatMap(([type, list]) => (list||[]).map(it => {
    const a = m.accounts[it.id], bal = ((type==='asset'?balances.assets:balances.liabilities)[it.id]||0)/A.WON;
    const roles = type==='asset' ? pick(A.ACCOUNT_ROLES, ['fin','pension','stock','deposit','none']) : pick(A.ACCOUNT_ROLES, A.LOAN_ROLES.concat('none'));
    return `<tr><td>${esc(it.name)} ${tag(a.guessed)}</td><td>${type==='asset'?'자산':'부채'}</td><td>${man(bal)}만</td>
      <td><select data-acc="${esc(it.id)}" data-f="role">${opts(roles, a.role)}</select></td>
      <td><select data-acc="${esc(it.id)}" data-f="owner">${opts(A.OWNERS, a.owner||'')}</select></td></tr>`; })).join('');
  const catTot = {}; for(const y in data.expenses) for(const mo in data.expenses[y]) for(const e of data.expenses[y][mo]||[]){ const c=(e.category||'').trim(); if(c) catTot[c]=(catTot[c]||0)+(Number(e.amount)||0)/A.WON; }
  const catRows = Object.keys(m.categories).map(c => `<tr><td>${esc(c)} ${tag(m.categories[c].guessed)}</td><td>${man(catTot[c]||0)}만</td>
      <td><select data-cat="${esc(c)}">${opts(A.CATEGORY_ROLES, m.categories[c].role)}</select></td></tr>`).join('');
  // 연결할 시뮬레이터 이벤트: 지금 계획의 '저축 외 큰 현금 흐름' + 대출 관련
  const evOpts = { '':'— 연결 안 함 —', ignore:'해당 없음 (평가액 변동 등)' };
  for(const e of SIM.out.cev){ const k = e.t; if(!(k in evOpts)) evOpts[k] = lab(k.replace(' {a}','').replace('{a} ','')) + ` (계획 ${e.y}년)`; }
  evOpts['대출 실행·일시 상환'] = '대출 실행·일시 상환';
  for(const b of res.bigTx) if(b.link && !(b.link in evOpts)) evOpts[b.link] = b.link;
  const bigRows = res.bigTx.map(b => `<tr><td>${esc(b.date)}</td><td>${esc(b.name)}</td><td style="color:${b.delta<0?'var(--critical)':'var(--good-text)'}">${b.delta>0?'+':''}${man(b.delta)}만</td>
      <td style="text-align:left">${esc(b.note)}</td><td><select data-big="${esc(b.key)}">${opts(evOpts, b.link)}</select></td></tr>`).join('');
  const ys = Object.values(res.years).sort((a,b)=>b.y-a.y);
  const at = s => s.asOf ? `<div class="lk-sub ${s.stale?'lk-warn':''}">${s.stale?'⚠ ':''}${esc(s.asOf)} 기록</div>` : (s.unknown ? '<div class="lk-sub">지금 잔액 (기록 없음)</div>' : '');
  const yRows = ys.map(r => `<tr>
      <td>${r.y}${r.partial?'<div class="lk-sub">진행 중</div>':''}</td>
      <td><b>${man(r.saving.total)}</b><div class="lk-sub">${r.saving.months}개월 · 퇴직연금 ${man(r.saving.toPension)}${r.saving.unlinked?` · 통장 미지정 ${man(r.saving.unlinked)}`:''}</div></td>
      <td>${man(r.saving.principal)}<div class="lk-sub">잔액 감소 ${man(r.principalHist)}</div></td>
      <td>${man(r.finStart.v)} → ${man(r.finEnd.v)}${at(r.finEnd)}${r.finStart.stale?`<div class="lk-sub lk-warn">⚠ 연초 ${esc(r.finStart.asOf)} 기록</div>`:''}</td>
      <td>${r.finDelta>=0?'+':''}${man(r.finDelta)}</td>
      <td>${pctTxt(r.ret.nominal)} / ${pctTxt(r.ret.real)}${r.ret.unlinkedBig?`<div class="lk-sub lk-warn">⚠ 연결 안 된 큰 거래 ${r.ret.unlinkedBig}건 포함</div>`:''}</td>
      <td>${man(r.pension.v)}</td><td>${man(r.loanTotal)}</td><td>${man(r.deposit.v)}</td>
      <td>${man(r.holdTax.total)}</td><td>${man(r.hi.total)}</td><td>${r.child.months?man(r.child.total/r.child.months):'—'}</td>
      <td>${man(r.finByOwner.wife)}${r.finByOwner.joint?`<div class="lk-sub">공동 ${man(r.finByOwner.joint)}</div>`:''}</td></tr>`).join('');
  const unsetOwner = Object.values(m.accounts).filter(a=>a.role==='fin' && !a.owner).length;
  pane.innerHTML = `
  <div class="stack">
  <section class="card">
    <h2>계좌 연결</h2>
    <div class="cap">가계부 계좌가 시뮬레이터의 어느 항목인지, 누구 명의인지 정합니다. <span class="lk-tag">추정</span>은 이름으로 자동 추정한 값이니 확인해 주세요.${unsetOwner?` 명의 미지정 금융자산 ${unsetOwner}개.`:''}</div>
    <table class="data"><tr><th>계좌</th><th>구분</th><th>지금 잔액</th><th>시뮬레이터 항목</th><th>명의</th></tr>${accRows}</table>
  </section>
  <section class="card">
    <h2>카테고리 연결</h2>
    <div class="cap">지출내역 카테고리 중 보유세·건강보험료·육아·교육비를 고르고, 저축 계산에서 뺄 것을 정합니다. 지출내역의 '저축'건은 그달 가계부에서 그 카테고리에 지정한 통장이 부채면 <b>대출 원금 상환</b>으로 따로 셉니다.</div>
    <table class="data"><tr><th>카테고리</th><th>전체 합계</th><th>역할</th></tr>${catRows || '<tr><td colspan="3">지출내역이 없습니다.</td></tr>'}</table>
  </section>
  <section class="card">
    <h2>큰 거래 연결 (잔액 변동 1,000만원 이상)</h2>
    <div class="cap">자산·부채 관리에서 기록한 큰 변동입니다. 시뮬레이터의 큰 현금 흐름(기존 집 매도, 계약금, 입주 정산, 보증금 등)에 연결하면 계획과 금액·시기를 비교하고, 금융자산 수익률 계산에서 순입금으로 처리합니다.</div>
    <table class="data"><tr><th>날짜</th><th>계좌</th><th>변동</th><th style="text-align:left">메모</th><th>연결할 이벤트</th></tr>${bigRows || '<tr><td colspan="5">해당하는 변동이 없습니다.</td></tr>'}</table>
  </section>
  <div class="row-save"><button class="primary" id="lkSave" ${dirty?'':'disabled'}>연결 저장</button><button id="lkUndo" ${dirty?'':'disabled'}>저장 전으로 되돌리기</button><span class="lk-sub">${dirty?'저장하지 않은 변경이 있습니다 — 아래 표에는 바로 반영됩니다.':'드라이브에 저장된 연결입니다.'}</span></div>
  <section class="card">
    <h2>연도별 실적 (만원, 그해 돈)</h2>
    <div class="cap">저축 = 지출내역의 '저축'건 합계(대출 원금 상환·제외 카테고리 빼고). 금융자산은 '금융자산' 계좌의 연초·연말 잔액이고, 기록이 가끔이라 가장 가까운 이전 기록을 씁니다(두 달 넘게 떨어지면 ⚠). 수익률 = (연말 − 연초 − 순입금) ÷ (연초 + 순입금/2), 실질은 물가 ${P.infl}%를 뺀 값입니다. 순입금 = 금융자산·통장 미지정으로 간 저축 + 연결한 큰 거래 + 그해 새로 등록한 계좌의 첫 잔액.</div>
    <div style="overflow-x:auto"><table class="data lk-years"><tr><th>연도</th><th>저축 (가)</th><th>대출 원금 상환</th><th>금융자산 연초 → 연말</th><th>증감 (나)</th><th>수익률 명목 / 실질</th><th>퇴직연금</th><th>대출</th><th>보증금</th><th>보유세</th><th>건보료</th><th>육아·교육 (월평균)</th><th>아내 명의 금융자산</th></tr>${yRows}</table></div>
  </section>
  </div>`;
  pane.querySelectorAll('select[data-acc]').forEach(s=>s.onchange=()=>{ const id=s.dataset.acc, cur=m.accounts[id];
    draft.accounts = draft.accounts||{}; draft.accounts[id] = Object.assign({ role:cur.role, owner:cur.owner||'' }, draft.accounts[id], { [s.dataset.f]: s.value }); draw(pane, ctx); });
  pane.querySelectorAll('select[data-cat]').forEach(s=>s.onchange=()=>{ draft.categories = draft.categories||{}; draft.categories[s.dataset.cat] = s.value; draw(pane, ctx); });
  pane.querySelectorAll('select[data-big]').forEach(s=>s.onchange=()=>{ draft.bigTx = draft.bigTx||{}; if(s.value) draft.bigTx[s.dataset.big] = s.value; else delete draft.bigTx[s.dataset.big]; draw(pane, ctx); });
  const save = pane.querySelector('#lkSave');
  save.onclick = async ()=>{
    // 화면에서 보고 확인한 추정값도 함께 확정해서 저장
    for(const id in m.accounts){ draft.accounts[id] = draft.accounts[id] || { role:m.accounts[id].role, owner:m.accounts[id].owner||'' }; }
    for(const c in m.categories){ draft.categories[c] = draft.categories[c] || m.categories[c].role; }
    await sset(MAP_KEY, draft); saved = JSON.parse(JSON.stringify(draft)); draw(pane, ctx); };
  pane.querySelector('#lkUndo').onclick = ()=>{ draft = JSON.parse(JSON.stringify(saved)); draw(pane, ctx); };
  if(ctx.relabel) ctx.relabel(pane);
}
function pick(obj, keys){ const o={}; for(const k of keys) o[k]=obj[k]; return o; }
// 3단계 점검 대시보드에서 쓰려고 마지막 집계를 꺼낼 수 있게 둔다
async function latest(ctx){ if(!saved) saved = Object.assign({ accounts:{}, categories:{}, bigTx:{} }, await sget(MAP_KEY, {})); if(!draft) draft = JSON.parse(JSON.stringify(saved)); if(!data) data = await loadData(); return A.compute(data, saved, { today: todayISO(), infl: ctx.P.infl }); }
root.RetireLink = { render, latest };
})(window);
