/* 은퇴 로드맵 — '계획 점검' 탭: 고정한 기준 계획 대비 가계부 실적 (만원·그해 돈)
   지금 화면의 시나리오는 '만약에' 비교선으로만 보여 준다. 집계 규칙은 RetireActuals.compare 참고. */
(function(root){
'use strict';
const A = root.RetireActuals;
const esc = s => String(s==null?'':s).replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const amt = v => v==null ? '—' : Math.abs(v)>=10000 ? (v/10000).toFixed(2)+'억' : Math.round(v).toLocaleString('ko-KR')+'만';
const sgn = v => v==null ? '—' : (v>=0?'+':'−')+amt(Math.abs(v));
const pct = v => v==null ? '—' : (v*100).toFixed(1)+'%';
let rebaseOn = false;   // '실적 반영해서 다시 계산'을 눌렀는지 (화면에서만 유지)
const badge = (bad, good, txt) => `<span class="ck-badge ${bad?'bad':good?'good':''}">${txt}</span>`;

async function render(pane, ctx){
  const { STORE, P, SIM } = ctx;
  if(!STORE.baselines.length){
    pane.innerHTML = `<section class="card"><h2>계획 점검</h2><div class="cap">아직 기준 계획이 없습니다. 비교할 시나리오를 고른 뒤 위의 <b>'기준 계획으로 고정'</b>을 누르세요. 고정한 계획은 이후 시나리오를 고쳐도 바뀌지 않고, 이력으로 쌓입니다(예: 2026-12 기준, 2027-12 기준).</div></section>`;
    return null;
  }
  pane.innerHTML = '<section class="card"><div class="cap">가계부 실적을 불러오는 중…</div></section>';
  const act = await root.RetireLink.latest(ctx);
  const sel = STORE.baselines.find(b=>b.name===STORE.baselineSel) || STORE.baselines[STORE.baselines.length-1];
  const bP = ctx.withFacts(root.RetireSchema.normalizeFrozen(sel.P, ctx.DEFAULTS)), plan = ctx.simulate(bP);
  const wifePath = ctx.wifeFund(bP).path;
  const cmp = A.compare(plan, SIM, act, wifePath);
  const rows = cmp.rows.filter(r=>!r.noPlan), cur = rows[rows.length-1];
  const lab = ctx.lab;

  // ---- 다시 계획하기: 가장 최근에 끝난 해의 연말 실적에서 기준 계획의 가정으로 다시 계산 ----
  const ri = A.rebaseInput(plan, act, typeof todayISO==='function' ? todayISO() : new Date().toISOString().slice(0,10));
  let re = null;
  if(rebaseOn && ri.ok){
    const p2 = Object.assign({}, bP, ri.overrides), S2 = ctx.simulate(p2, null, ri.actuals);
    re = { S:S2, req0: ctx.requiredReturn(bP), req1: ctx.requiredReturn(p2, ri.actuals) };
  }
  const reqTxt = v => v==null ? '15% 초과' : v<=-1.99 ? '−2% 이하' : v.toFixed(1)+'%';
  const delta = (a, b, f, unit) => a==null||b==null ? '' : `<span class="ck-badge ${b-a<0?'bad':b-a>0?'good':''}">${b-a>=0?'+':'−'}${f(Math.abs(b-a))}${unit||''}</span>`;
  const reHtml = !ri.ok ? `<div class="cap">${esc(ri.why)}</div>` : `
    <div class="row-save"><button class="primary" id="ckRebase">${rebaseOn?'다시 계산 끄기':'실적 반영해서 다시 계산'}</button>
      <span class="lk-sub">${ri.Y}년 말 실적(금융자산${ri.actuals.years[ri.Y].RA!=null?'·DC/IRP':''}${ri.actuals.years[ri.Y].mort!=null?'·주담대':''}${ri.actuals.years[ri.Y].unsec!=null?'·무담보 부채':''})에서 기준 계획의 가정으로 다시 출발합니다.${ri.actuals.done.length?` 이미 일어난 이벤트 ${ri.actuals.done.length}개는 다시 반영하지 않습니다.`:''}</span></div>
    ${re ? `<div class="kpis k4" style="margin-top:12px">
      <div class="kpi"><div class="l">${bP.endAge}세 금융자산 (실질)</div><div class="v">${ctx.fE(re.S.atEnd)}</div><div class="d">기준 계획 ${ctx.fE(plan.atEnd)} ${delta(plan.atEnd/1e4, re.S.atEnd/1e4, v=>v.toFixed(1), '억')}</div></div>
      <div class="kpi"><div class="l">금융자산 고갈 나이</div><div class="v">${re.S.depleteAge?re.S.depleteAge+'세':'없음'}</div><div class="d">기준 계획 ${plan.depleteAge?plan.depleteAge+'세':'없음'}</div></div>
      <div class="kpi"><div class="l">학군지 이사 매수 부족액 (명목)</div><div class="v">${ctx.fE(re.S.buyShort)}</div><div class="d">기준 계획 ${ctx.fE(plan.buyShort)} ${delta(-plan.buyShort/1e4, -re.S.buyShort/1e4, v=>v.toFixed(1), '억')}</div></div>
      <div class="kpi"><div class="l">목표에 필요한 적립기 수익률</div><div class="v">${reqTxt(re.req1)}</div><div class="d">기준 계획 ${reqTxt(re.req0)} · 가정 ${bP.rAcc.toFixed(1)}%</div></div>
    </div>` : ''}
    ${ri.notes.length ? `<ul class="checks">${ri.notes.map(n=>`<li><span class="ic no">!</span><span>${esc(lab(n))}</span></li>`).join('')}</ul>` : ''}`;

  // ---- 올해 요약 ----
  let kpi = '';
  if(cur){
    const s = cur.saving, f = cur.fin, l = cur.loans.mort, rt = cur.ret;
    kpi = `<div class="kpis k4">
      <div class="kpi"><div class="l">${cur.y}년 저축 달성률${cur.partial?` (${s.months}월까지)`:''}</div><div class="v">${pct(s.rate)}</div>
        <div class="d">${s.months===0?badge(false,false,`아직 ${cur.y}년 지출내역 없음`):s.planYear==null?badge(false,false,'이 해는 계획 저축 없음'):badge(s.behind, s.rate>=1, s.behind?'⚠ 계획의 80% 미만':s.rate>=1?'✓ 계획 이상':'계획 근처')} 실적 ${amt(s.act)} / 계획 ${amt(s.plan)}${s.planYear!=null&&cur.partial?` (연 ${amt(s.planYear)})`:''}</div></div>
      <div class="kpi"><div class="l">금융자산${f.net?' (신용대출 뺀 순액)':''}</div><div class="v">${sgn(f.diff)}</div>
        <div class="d">${badge(f.behind, f.diff>=0, f.behind?'⚠ 계획보다 뒤처짐':f.diff>=0?'✓ 계획보다 앞섬':'계획 근처')} 실적 ${amt(f.act)} / 계획 ${amt(f.plan)}${f.stale?' · ⚠ 오래된 기록':''}</div></div>
      <div class="kpi"><div class="l">주담대 + 신용대출</div><div class="v">${sgn(l.act-l.plan)}</div><div class="d">실적 ${amt(l.act)} / 계획 ${amt(l.plan)}</div></div>
      <div class="kpi"><div class="l">금융자산 실질 수익률${cur.partial?' (올해 진행분)':''}</div><div class="v">${pct(rt.act)}</div>
        <div class="d">${badge(rt.act!=null && rt.act<rt.assume, rt.act!=null && rt.act>=rt.assume, `가정 ${pct(rt.assume)}`)}${rt.unlinkedBig?` · ⚠ 연결 안 된 큰 거래 ${rt.unlinkedBig}건`:''}</div></div>
    </div>`;
  }

  // ---- 표 ----
  const yr = r => `${r.y}${r.partial?'<div class="lk-sub">진행 중</div>':''}`;
  const t1 = rows.map(r=>`<tr><td>${yr(r)}</td>
    <td>${amt(r.saving.plan)}</td><td>${amt(r.saving.act)}</td><td>${badge(r.saving.behind, r.saving.rate>=1, pct(r.saving.rate))}</td>
    <td>${amt(r.fin.plan)}</td><td>${amt(r.fin.whatIf)}</td><td>${amt(r.fin.act)}${r.fin.net?'<div class="lk-sub">신용대출 뺀 순액</div>':''}${r.fin.stale?'<div class="lk-sub lk-warn">⚠ 오래된 기록</div>':''}</td>
    <td>${badge(r.fin.behind, r.fin.diff>=0, sgn(r.fin.diff))}</td>
    <td>${pct(r.ret.act)} <span class="lk-sub">/ ${pct(r.ret.assume)}</span></td></tr>`).join('');
  const lr = x => `<td>${amt(x.plan)}</td><td>${amt(x.act)}</td>`;
  const t2 = rows.map(r=>`<tr><td>${yr(r)}</td>${lr(r.loans.mort)}${lr(r.loans.reloc)}${lr(r.loans.midLoan)}${lr(r.loans.unsec)}</tr>`).join('');
  const t3 = rows.map(r=>`<tr><td>${yr(r)}</td>${lr(r.holdTax)}${lr(r.hi)}
    <td>${amt(r.wife.plan)}</td><td>${amt(r.wife.act)}${r.wife.joint?`<div class="lk-sub">공동 ${amt(r.wife.joint)} (참고, 미포함)</div>`:''}</td>
    <td>${amt(r.stock.plan)}</td><td>${amt(r.stock.act)}</td></tr>`).join('');
  const flows = cmp.flows.map(f=>{ const dy = f.act==null||!f.actYears.length ? null : f.actYears[0]-f.planY;
    return `<tr><td style="text-align:left">${esc(lab(f.t.replace('{a}', ctx.fE(f.a||0))))}</td><td>${f.planY}</td><td>${sgn(f.plan)}</td>
      <td>${f.act==null?'<span class="lk-sub">연결한 거래 없음</span>':esc(f.actYears.join(', '))}</td><td>${f.act==null?'—':sgn(f.act)}</td>
      <td>${f.act==null?'—':sgn(f.act-f.plan)}${dy?`<div class="lk-sub">${dy>0?dy+'년 늦음':(-dy)+'년 이름'}</div>`:''}</td></tr>`; }).join('');
  const extra = cmp.extra.map(b=>`<li>${esc(b.date)} ${esc(b.name)} ${sgn(b.delta)} → ${esc(lab(b.link))}</li>`).join('');

  pane.innerHTML = `<div class="stack">
  <section class="card">
    <h2>계획 점검</h2>
    <div class="cap">기준 계획 <select id="ckBase">${STORE.baselines.map(b=>`<option ${b===sel?'selected':''}>${esc(b.name)}</option>`).join('')}</select>
      · ${esc(sel.date)}에 '${esc(sel.from||'')}'에서 고정 · 만약에 = 지금 화면 시나리오 '${esc(STORE.active)}'.
      금액은 그해 돈(명목)이고 잔액은 연말 기준, 올해는 저축을 지출내역이 있는 달까지 월 비례로, 잔액은 오늘 날짜로 맞춰 비교합니다.</div>
  </section>
  ${kpi}
  <section class="card"><h2>다시 계획하기</h2>${reHtml}</section>
  <section class="card">
    <h2>금융자산 — 기준 계획 · 만약에 · 실적${re?' · 다시 계산':''}</h2>
    <div class="legend" id="ckLg"></div>
    <svg id="ckChart" viewBox="0 0 900 300"></svg>
  </section>
  <section class="card"><h2>저축 · 금융자산 · 수익률</h2>
    <div class="cap">저축 계획은 기준 계획의 연간 저축(이사 전 증액 저축을 켰다면 포함). 계획 현금이 마이너스인 해는 실제 금융자산에서 신용대출·마이너스통장을 뺀 순액과 비교합니다. 수익률은 실질, 가정은 입주 연도까지 현금 수익률·그 뒤 적립기 수익률입니다.</div>
    <div style="overflow-x:auto"><table class="data lk-years"><tr><th>연도</th><th>저축 계획</th><th>저축 실적</th><th>달성률</th><th>금융자산 계획</th><th>만약에</th><th>실적</th><th>차이</th><th>실질 수익률 / 가정</th></tr>${t1}</table></div></section>
  <section class="card"><h2>대출 잔액</h2>
    <div class="cap">주담대+신용대출은 계획의 주담대 잔액과, 이주비·중도금 대출은 입주 때 한꺼번에 갚는 계획값(이주비 고정액, 중도금 자납 연도부터 분담금의 40%)과, 기존 무담보 부채는 기존 집 매도 때까지의 계획값과 비교합니다.</div>
    <div style="overflow-x:auto"><table class="data lk-years"><tr><th rowspan="2">연도</th><th colspan="2">주담대 + 신용대출</th><th colspan="2">이주비</th><th colspan="2">중도금 대출</th><th colspan="2">기존 무담보 부채</th></tr>
      <tr><th>계획</th><th>실적</th><th>계획</th><th>실적</th><th>계획</th><th>실적</th><th>계획</th><th>실적</th></tr>${t2}</table></div></section>
  <section class="card"><h2>보유세 · 건강보험료 · 아내 자금 · 우리사주</h2>
    <div class="cap">보유세·건보료 계획은 기준 계획의 예측(명목, 올해는 경과 비율만큼). 아내 자금은 아내 명의 계좌만 인정하고(공동 계좌는 참고로만), 계획은 시뮬레이터의 아내 자금 경로입니다. 우리사주는 계획에 평가액 변동이 없어 실제 평가액은 참고용입니다.</div>
    <div style="overflow-x:auto"><table class="data lk-years"><tr><th rowspan="2">연도</th><th colspan="2">보유세</th><th colspan="2">건강보험료</th><th colspan="2">아내 자금</th><th colspan="2">우리사주 (참고)</th></tr>
      <tr><th>계획</th><th>실적</th><th>계획</th><th>실적</th><th>계획 경로</th><th>아내 명의</th><th>계획</th><th>평가액</th></tr>${t3}</table></div></section>
  <section class="card"><h2>큰 현금 흐름 — 금액·시기</h2>
    <div class="cap">'실적 연결' 탭에서 큰 거래를 계획 이벤트에 연결하면 여기서 비교합니다.</div>
    <table class="data"><tr><th style="text-align:left">계획 이벤트</th><th>계획 연도</th><th>계획 금액</th><th>실제 연도</th><th>실제 금액</th><th>차이</th></tr>${flows}</table>
    ${extra?`<div class="cap" style="margin-top:8px">계획에 없는 이벤트에 연결한 거래</div><ul class="checks">${extra}</ul>`:''}</section>
  </div>`;

  pane.querySelector('#ckBase').onchange = e => { STORE.baselineSel = e.target.value; ctx.persist(); render(pane, ctx); };
  const rb = pane.querySelector('#ckRebase'); if(rb) rb.onclick = ()=>{ rebaseOn = !rebaseOn; render(pane, ctx); };
  drawChart(pane, ctx, plan, SIM, rows, act, re && re.S, ri.Y);
  ctx.relabel(pane);
  return act;
}

function drawChart(pane, ctx, plan, whatIf, rows, act, reS, reY){
  const { frame, el, css, hoverLayer, showTip } = ctx, E = 10000;
  const thisY = rows.length ? rows[rows.length-1].y : 2026;
  const x1 = Math.min(2097, Math.max(plan.p.moveInYear+6, thisY+5));
  const ys = []; for(let y=2026; y<=x1; y++) ys.push(y);
  const pv = ys.map(y=>plan.out.F[y-2026]/E), wv = ys.map(y=>whatIf.out.F[y-2026]/E), rv = reS ? ys.map(y=>reS.out.F[y-2026]/E) : [];
  const pts = Object.values(act.years).filter(r=>r.y>=2026 && !r.finEnd.unknown).map(r=>({ x: Math.max(2026, r.partial? r.y-1+r.frac : r.y), v: r.finEnd.v/E, y:r.y }));
  const all = pv.concat(wv, rv, pts.map(p=>p.v));
  const svg = pane.querySelector('#ckChart'), W=900, H=300, m={l:52,r:16,t:14,b:28};
  const fr = frame(svg, W, H, m, 2026, x1, Math.min(0, ...all)*1.1, Math.max(1, ...all)*1.1, t=>t+'억');
  const line = (vals, color, dash) => el('path', { d:'M'+ys.map((y,i)=>`${fr.x(y)},${fr.y(vals[i])}`).join('L'), fill:'none', stroke:css(color), 'stroke-width':2.2, 'stroke-dasharray':dash||'' }, fr.g);
  line(pv, '--s1'); line(wv, '--s2', '6 4');
  if(reS){ const ry = ys.filter(y=>y>=reY), rr = ry.map(y=>reS.out.F[y-2026]/E); el('path', { d:'M'+ry.map((y,i)=>`${fr.x(y)},${fr.y(rr[i])}`).join('L'), fill:'none', stroke:css('--s3'), 'stroke-width':2.6 }, fr.g); }
  pts.forEach(p=>el('circle', { cx:fr.x(p.x), cy:fr.y(p.v), r:5, fill:css('--surface-1'), stroke:css('--text-primary'), 'stroke-width':2 }, fr.g));
  ctx.legend('ckLg', [['기준 계획','--s1'],['만약에 (지금 화면)','--s2']].concat(reS?[[`다시 계산 (${reY}년 말 실적에서)`,'--s3']]:[]).concat([['실적 (가계부)','dot']]));
  hoverLayer(svg, fr, 2026, x1, (evt, y)=>{ const i=y-2026, p=pts.find(q=>q.y===y);
    showTip(evt, `<div class="t">${y}년 말 (그해 돈)</div><div class="r"><span><i style="background:var(--s1)"></i>기준 계획</span><b>${ctx.fE(plan.out.F[i])}</b></div><div class="r"><span><i style="background:var(--s2)"></i>만약에</span><b>${ctx.fE(whatIf.out.F[i])}</b></div>${reS && y>=reY?`<div class="r"><span><i style="background:var(--s3)"></i>다시 계산</span><b>${ctx.fE(reS.out.F[i])}</b></div>`:''}${p?`<div class="r"><span>실적</span><b>${ctx.fE(p.v*E)}</b></div>`:''}`); });
}
root.RetireCheck = { render };
})(window);
