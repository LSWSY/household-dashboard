/* 은퇴 로드맵 — 가계부 실적 집계 (화면 없음, 브라우저·Node 공용)
   입력: 가계부 데이터 { config, balances, history, expenses:{연도:{월:[...]}}, ledgers:{연도:{월:{husband,wife}}} } (원)
         매핑 { accounts:{계좌id:{role, owner}}, categories:{카테고리:role}, bigTx:{후보key:연결할 이벤트} }
   출력: 연도별 실적 (만원, 명목) */
(function(root){
'use strict';
const WON = 10000;            // 원 → 만원
const BIG_TX = 1e7;           // 큰 거래 후보: 잔액 변동 1,000만원 이상
const STALE_DAYS = 62;        // 기준일에서 이만큼 떨어진 기록이면 '오래된 기록'
const OPENING = '항목 신규 등록'; // 가계부가 계좌를 처음 만들 때 남기는 기록
const ACCOUNT_ROLES = { fin:'금융자산', pension:'퇴직연금', stock:'우리사주 (참고만)', deposit:'월세 보증금', mortgage:'주담대', credit:'신용대출·마이너스통장', reloc:'이주비', midLoan:'중도금 대출', otherLoan:'기존 무담보 부채', none:'제외' };
const LOAN_ROLES = ['mortgage','credit','reloc','midLoan','otherLoan'];
const OWNERS = { husband:'남편', wife:'아내', joint:'공동', '':'미지정' };
const CATEGORY_ROLES = { none:'일반 지출', holdTax:'보유세 (재산세·종부세)', hi:'건강보험료', child:'육아·교육비', loanPrincipal:'대출 원금 상환', excludeSaving:'저축 계산에서 제외' };

// ---- 자동 추정 (이름 키워드) ----
function guessAccount(item, type){
  const n = item.name || '';
  let role;
  if(type==='liability') role = /주담대|주택담보|잔금/.test(n) ? 'mortgage' : /신용|마이너스/.test(n) ? 'credit' : /이주비/.test(n) ? 'reloc' : /중도금/.test(n) ? 'midLoan' : 'otherLoan';
  else role = /IRP|퇴직|DC|DB|연금/i.test(n) ? 'pension' : /보증금/.test(n) ? 'deposit' : /우리사주|자사주/.test(n) ? 'stock' : 'fin';
  const owner = /아내|와이프|부인/.test(n) ? 'wife' : /남편/.test(n) ? 'husband' : /공동/.test(n) ? 'joint' : '';
  return { role, owner };
}
function guessCategory(name){
  return /재산세|종부세|보유세/.test(name) ? 'holdTax' : /건강보험|건보/.test(name) ? 'hi'
    : /육아|교육|아이|유치원|어린이집|학원|기저귀|분유/.test(name) ? 'child' : /원금|대출 ?상환/.test(name) ? 'loanPrincipal' : 'none';
}
// 저장된 매핑에 없는 계좌·카테고리는 추정값으로 채운다 (guessed=true 로 표시)
function withGuesses(data, mapping){
  const m = { accounts:{}, categories:{}, bigTx:Object.assign({}, (mapping||{}).bigTx) };
  const saved = mapping || {};
  for(const [type, list] of [['asset', data.config.assets||[]], ['liability', data.config.liabilities||[]]])
    for(const it of list){ const s = (saved.accounts||{})[it.id]; m.accounts[it.id] = s ? Object.assign({type, guessed:false}, s) : Object.assign({type, guessed:true}, guessAccount(it, type)); }
  for(const c of categoriesOf(data)){ const s = (saved.categories||{})[c]; m.categories[c] = s ? { role:s, guessed:false } : { role:guessCategory(c), guessed:true }; }
  return m;
}
function categoriesOf(data){
  const set = new Set();
  for(const y in data.expenses||{}) for(const mo in data.expenses[y]) for(const e of data.expenses[y][mo]||[]) if((e.category||'').trim()) set.add(e.category.trim());
  for(const y in data.ledgers||{}) for(const mo in data.ledgers[y]) for(const p of ['husband','wife']){ const d=(data.ledgers[y][mo]||{})[p]; if(d) Object.keys(d.baseline||{}).forEach(c=>set.add(c)); }
  return [...set].sort();
}

// ---- 잔액 다시 만들기 ----
const dayDiff = (a,b) => Math.round((Date.parse(a)-Date.parse(b))/864e5);
// date(YYYY-MM-DD) 그날 끝의 잔액(원). 기록이 없으면 지금 잔액을 쓰고 asOf=null
function balanceAt(type, id, date, data){
  const list = ((data.history||{})[type==='liability'?'liability':'asset']||{})[id] || [];
  const cur = ((data.balances||{})[type==='liability'?'liabilities':'assets']||{})[id] || 0;
  if(!list.length) return { v:cur, asOf:null };
  let last = null; for(const h of list) if(h.date<=date) last = h;
  if(last) return { v:Number(last.value)||0, asOf:last.date };
  const first = list[0];
  if(first.note===OPENING) return { v:0, asOf:first.date };   // 그때는 없던 계좌
  return { v:(Number(first.value)||0)-(Number(first.delta)||0), asOf:null };
}
function sumRole(roles, date, data, m, owner){
  let v = 0, oldest = null, unknown = false;
  for(const id in m.accounts){ const a = m.accounts[id]; if(!roles.includes(a.role)) continue; if(owner!=null && (a.owner||'')!==owner) continue;
    const b = balanceAt(a.type, id, date, data); v += b.v;
    if(b.asOf===null) unknown = true; else if(!oldest || Math.abs(dayDiff(date,b.asOf))>Math.abs(dayDiff(date,oldest))) oldest = b.asOf; }
  return { v:v/WON, asOf:oldest, unknown, stale: oldest!=null && Math.abs(dayDiff(date, oldest))>STALE_DAYS };
}

// ---- 지출내역의 '저축'건 분류 ----
// 그달 가계부에서 그 카테고리에 지정한 통장으로 행선지를 정한다
function destOf(data, y, mo, person, cat){
  const d = (((data.ledgers||{})[y]||{})[mo]||{})[person];
  return d && d.accounts ? (d.accounts[cat]||'') : '';
}
function savingsOfYear(data, m, y){
  const r = { total:0, toFin:0, toPension:0, unlinked:0, principal:0, excluded:0, byMonth:Array(12).fill(0), months:0 };
  const months = (data.expenses||{})[y] || {};
  for(const mo in months){ let any = false;
    for(const e of months[mo]||[]){
      if(e.kind!=='저축') continue; any = true;
      const amt = (Number(e.amount)||0)/WON, cat = (e.category||'').trim(), crole = (m.categories[cat]||{}).role;
      if(crole==='excludeSaving'){ r.excluded += amt; continue; }
      const acc = destOf(data, y, mo, e.person, cat), a = m.accounts[acc];
      if(crole==='loanPrincipal' || (a && a.type==='liability')){ r.principal += amt; continue; }
      if(a && a.role==='none'){ r.excluded += amt; continue; }
      r.total += amt; r.byMonth[mo-1] += amt;
      if(!a) r.unlinked += amt; else if(a.role==='pension') r.toPension += amt; else r.toFin += amt;
    }
    if(any) r.months++;
  }
  return r;
}
function categorySum(data, m, y, role){
  let t = 0, months = new Set(); const all = (data.expenses||{})[y] || {};
  for(const mo in all) for(const e of all[mo]||[]){ const cat=(e.category||'').trim(); if((m.categories[cat]||{}).role!==role || e.kind==='저축') continue; t += (Number(e.amount)||0)/WON; months.add(mo); }
  return { total:t, months:months.size };
}

// ---- 큰 거래 후보 ----
function bigTxCandidates(data, m){
  const out = [];
  for(const [type, key] of [['asset','asset'],['liability','liability']]){
    const h = (data.history||{})[key] || {};
    for(const id in h) (h[id]||[]).forEach((e,i)=>{ if(Math.abs(Number(e.delta)||0) < BIG_TX) return;
      const list = type==='asset' ? data.config.assets : data.config.liabilities, it = (list||[]).find(x=>x.id===id);
      const k = `${type}:${id}:${i}`;
      out.push({ key:k, type, id, name: it ? it.name : '(삭제된 계좌)', date:e.date, y:+e.date.slice(0,4), delta:(Number(e.delta)||0)/WON, note:e.note||'', link:(m.bigTx||{})[k]||'', role:(m.accounts[id]||{}).role });
    }); }
  return out.sort((a,b)=>a.date<b.date?-1:1);
}

// ---- 연도별 실적 ----
// opts: { today:'YYYY-MM-DD', infl:물가(%) }
function compute(data, mapping, opts){
  const m = withGuesses(data, mapping), today = opts.today, thisYear = +today.slice(0,4);
  const big = bigTxCandidates(data, m);
  const years = new Set([thisYear]);
  for(const y in data.expenses||{}) years.add(+y);
  for(const key of ['asset','liability']) for(const id in (data.history||{})[key]||{}) for(const e of data.history[key][id]||[]) years.add(+e.date.slice(0,4));
  const rows = {};
  for(const y of [...years].filter(y=>y<=thisYear).sort()){
    const start = `${y-1}-12-31`, end = y===thisYear ? today : `${y}-12-31`;
    const frac = y===thisYear ? Math.max(1, dayDiff(today, start))/365 : 1;
    const finS = sumRole(['fin'], start, data, m), finE = sumRole(['fin'], end, data, m);
    const sav = savingsOfYear(data, m, y);
    // 금융자산 순입금 = 저축(금융자산·미지정 통장으로 간 몫) + 연결한 큰 거래 중 금융자산 계좌 몫
    const linkedIn = big.filter(b=>b.y===y && b.role==='fin' && b.link && b.link!=='ignore').reduce((t,b)=>t+b.delta,0);
    const unlinkedBig = big.filter(b=>b.y===y && b.role==='fin' && !b.link && b.note!==OPENING).length;
    // 그해 새로 등록한 금융자산 계좌의 첫 잔액은 원래 있던 돈을 옮겨 적은 것 → 순입금 (연결한 것은 위에서 이미 셈)
    let opening = 0;
    for(const id in m.accounts){ const a=m.accounts[id]; if(a.type!=='asset' || a.role!=='fin') continue;
      (((data.history||{}).asset||{})[id]||[]).forEach((e,i)=>{ if(e.note===OPENING && +e.date.slice(0,4)===y && !(m.bigTx||{})[`asset:${id}:${i}`]) opening += (Number(e.delta)||0)/WON; }); }
    const netIn = sav.toFin + sav.unlinked + linkedIn + opening;
    const denom = finS.v + netIn/2;
    const nominal = denom>0 ? (finE.v - finS.v - netIn)/denom : null;
    const infl = Math.pow(1+(opts.infl||0)/100, frac) - 1;
    // 대출 원금 상환: 부채 잔액이 줄어든 기록(연결한 큰 거래 = 대출 실행·일시 상환 등은 제외)
    let principalHist = 0;
    for(const id in m.accounts){ const a=m.accounts[id]; if(a.type!=='liability' || a.role==='none') continue;
      (((data.history||{}).liability||{})[id]||[]).forEach((e,i)=>{ if(+e.date.slice(0,4)!==y) return; const d=Number(e.delta)||0; if(d<0 && !(m.bigTx||{})[`liability:${id}:${i}`]) principalHist += -d/WON; }); }
    const owners = {}; for(const o of ['husband','wife','joint','']) owners[o] = sumRole(['fin'], end, data, m, o).v;
    const loans = {}; for(const r of LOAN_ROLES) loans[r] = sumRole([r], end, data, m);
    rows[y] = { y, partial: y===thisYear, frac, start, end,
      saving: sav, finStart: finS, finEnd: finE, finDelta: finE.v-finS.v,
      ret: { nominal, real: nominal==null ? null : (1+nominal)/(1+infl)-1, netIn, linkedIn, opening, unlinkedBig },
      pension: sumRole(['pension'], end, data, m), deposit: sumRole(['deposit'], end, data, m), stock: sumRole(['stock'], end, data, m),
      expMonths: Math.max(0, ...Object.keys((data.expenses||{})[y]||{}).filter(mo=>((data.expenses[y][mo])||[]).length).map(Number)),
      loans, loanTotal: LOAN_ROLES.reduce((t,r)=>t+loans[r].v,0), principalHist,
      holdTax: categorySum(data, m, y, 'holdTax'), hi: categorySum(data, m, y, 'hi'), child: categorySum(data, m, y, 'child'),
      finByOwner: owners };
  }
  return { mapping: m, bigTx: big, years: rows };
}

// ---- 계획 대비 실적 (3단계 점검) ----
// plan: simulate(기준 계획) 결과, whatIf: simulate(지금 화면 시나리오) 결과, act: compute() 결과. 모두 만원·명목.
// 진행 중인 해는 월 비례(저축)·직선 보간(잔액)으로 맞춘다.
const BEHIND_SAVING = 0.8, BEHIND_FIN = 0.05;
function compare(plan, whatIf, act, wifePath){
  const P = plan.p, rows = [];
  const at = (S, key, y, frac) => { const i = y-2026, a = S.out[key]; if(i<0 || i>=a.length) return null; return (frac<1 && i>0) ? a[i-1]+(a[i]-a[i-1])*frac : a[i]; };
  const burden = P.allot-P.appraisal;
  for(const r of Object.values(act.years).sort((a,b)=>a.y-b.y)){
    const y = r.y, frac = r.partial ? r.frac : 1, i = y-2026;
    if(i<0){ rows.push({ y, noPlan:true, act:r }); continue; }
    // 저축: 진행 중인 해는 지출내역이 있는 마지막 달까지 월 비례 (이사 전 증액 저축을 켠 계획이면 그 금액 포함)
    const svPlanYear = (plan.out.sv[y]||{}).total, months = r.partial ? r.expMonths : 12;
    const svPlan = svPlanYear==null ? null : svPlanYear*months/12;
    const saving = { plan: svPlan, planYear: svPlanYear, months, act: r.saving.total, rate: svPlan>0 ? r.saving.total/svPlan : null };
    saving.behind = saving.rate!=null && saving.rate < BEHIND_SAVING;
    // 금융자산: 계획이 마이너스(빌린 것으로 계산)인 해는 실제도 신용대출·마이너스통장을 뺀 순액으로 비교
    const fPlan = at(plan, 'F', y, frac), fIf = at(whatIf, 'F', y, frac);
    const net = fPlan!=null && fPlan<0;
    const fAct = net ? r.finEnd.v - r.loans.credit.v : r.finEnd.v;
    const fin = { plan: fPlan, whatIf: fIf, act: fAct, net, diff: fPlan==null ? null : fAct-fPlan, stale: r.finEnd.stale };
    fin.behind = fPlan!=null && fin.diff < -Math.max(Math.abs(fPlan)*BEHIND_FIN, 100);
    // 대출: 주담대+신용대출은 out.mort, 이주비·중도금 대출은 입주 때 한꺼번에 갚는 계획값, 기존 무담보 부채는 기존 집 매도 때까지
    const loans = {
      mort:   { plan: at(plan, 'mort', y, frac), act: r.loans.mortgage.v + r.loans.credit.v },
      reloc:  { plan: y < P.moveInYear ? P.relocLoan : 0, act: r.loans.reloc.v },
      midLoan:{ plan: (y >= P.midPayYear && y < P.moveInYear) ? burden*0.40 : 0, act: r.loans.midLoan.v },
      unsec:  { plan: y < P.oldSaleYear ? P.unsecDebt : 0, act: r.loans.otherLoan.v },
    };
    // 수익률 가정(실질): 입주 연도까지 현금 수익률, B안이면 이사 연도까지 매수 자금 수익률, 그 뒤 은퇴 전 적립기, 은퇴 후 — engine.js 의 rF 와 같은 규칙
    const assume = y <= P.moveInYear ? P.cashReal : (P.moveMode==="B" && y <= P.move2Year ? P.rMove : (y < plan.R ? P.rAcc : P.rRet));
    const tx = plan.out.tx[y] || {};
    rows.push({ y, partial: r.partial, frac, act: r, saving, fin, loans,
      ret: { act: r.ret.real, nominal: r.ret.nominal, assume: assume/100, unlinkedBig: r.ret.unlinkedBig },
      holdTax: { plan: tx.ptax ? tx.ptax*frac : 0, act: r.holdTax.total },
      hi: { plan: tx.hi ? tx.hi*frac : 0, act: r.hi.total },
      wife: { plan: wifePath && y in wifePath ? wifePath[y] : null, act: r.finByOwner.wife, joint: r.finByOwner.joint },
      stock: { plan: y < P.stockYear ? P.stock : 0, act: r.stock.v } });
  }
  // 큰 현금 흐름: 계획 이벤트마다 연결한 실제 거래의 합계·날짜
  const flows = plan.out.cev.map(e => { const linked = act.bigTx.filter(b => b.link===e.t);
    const sum = linked.reduce((t,b)=>t+b.delta,0), years = [...new Set(linked.map(b=>b.y))];
    return { t:e.t, a:e.a, planY:e.y, plan:e.v, act: linked.length ? sum : null, actYears: years, items: linked }; });
  const planned = new Set(plan.out.cev.map(e=>e.t));
  const extra = act.bigTx.filter(b => b.link && b.link!=='ignore' && !planned.has(b.link));
  return { rows, flows, extra };
}

// ---- 다시 계산하기 입력 (4단계) ----
// 가장 최근에 끝난 해(Y)의 연말 실적으로 엔진 actuals 를 만든다. 그 이전 해의 실적은 차트의 점으로만 쓴다.
function rebaseInput(plan, act, today){
  const P = plan.p, Y = +today.slice(0,4) - 1, r = act.years[Y];
  if(Y < 2026) return { ok:false, why:`${Y+1}년이 끝난 뒤(${Y+2}년 1월부터) ${Y+1}년 연말 실적으로 다시 계산할 수 있습니다.` };
  if(!r) return { ok:false, why:`${Y}년 실적이 없습니다.` };
  const has = role => Object.values(act.mapping.accounts).some(a=>a.role===role);
  const notes = [];
  // 계획에 신용대출이 없는 해면 실제 신용대출·마이너스통장은 금융자산에서 뺀 순액으로 (엔진은 빌린 돈을 마이너스 현금으로 계산)
  const planCredit = P.moveMode==='B' && plan.buyCredit>0 && Y>=P.move2Year;
  const a = { F: r.finEnd.v - (planCredit ? 0 : r.loans.credit.v) };
  if(has('pension')) a.RA = r.pension.v;
  if(has('mortgage')) a.mort = r.loans.mortgage.v;
  if(has('otherLoan')) a.unsec = r.loans.otherLoan.v;
  // 이미 일어난 이벤트: 실적 연결에서 계획 이벤트에 연결한 거래 중 Y년 말까지 일어난 것
  const kOf = {}; for(const e of plan.out.cev) if(e.k) kOf[e.t] = e.k;
  const done = [...new Set(act.bigTx.filter(b=>b.link && kOf[b.link] && b.date<=`${Y}-12-31`).map(b=>kOf[b.link]))];
  const overrides = {};
  if(has('stock') && Y < P.stockYear && !done.includes('stock')) overrides.stock = r.stock.v;
  // 안내
  if(r.finEnd.stale) notes.push(`${Y}년 말 금융자산 중 ${r.finEnd.asOf} 기록을 쓴 계좌가 있습니다. 연말 평가액으로 갱신하면 더 정확해집니다.`);
  if(Y < P.moveInYear && has('reloc') && Math.abs(r.loans.reloc.v - P.relocLoan) >= 1)
    notes.push(`실제 이주비 대출 잔액(${Math.round(r.loans.reloc.v).toLocaleString()}만)이 계획(${Math.round(P.relocLoan).toLocaleString()}만)과 다릅니다. 입주 정산은 공식대로 계산하니 ⑪ 고정 사실의 '이주비 대출'을 고쳐 주세요.`);
  const passed = plan.out.cev.filter(e=>e.k && e.y<=Y && !done.includes(e.k));
  if(passed.length) notes.push(`계획상 ${Y}년까지 일어났어야 하지만 연결한 거래가 없는 이벤트: ${passed.map(e=>`${e.t} (${e.y})`).join(', ')}. 다시 계산에서는 지난 일로 보고 앞으로 반영하지 않으니, 아직 안 일어났다면 계획의 연도를 고쳐 주세요.`);
  return { ok:true, Y, actuals:{ years:{ [Y]: a }, done }, overrides, notes };
}

const ACTUALS = { WON, BIG_TX, ACCOUNT_ROLES, LOAN_ROLES, OWNERS, CATEGORY_ROLES, guessAccount, guessCategory, withGuesses, compare, rebaseInput, categoriesOf, balanceAt, savingsOfYear, bigTxCandidates, compute };
root.RetireActuals = ACTUALS;
if(typeof module!=='undefined') module.exports = ACTUALS;
})(typeof window!=='undefined' ? window : globalThis);
