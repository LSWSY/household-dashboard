/* 은퇴 로드맵 — 계산 엔진 (화면 없음, 브라우저·Node 공용)
   금액은 만원(명목). 개인 수치는 모두 입력값 p 로 받습니다 — 이 파일에 가족의 실제 수치를 적지 마세요. */
(function(root){
'use strict';
const RU = (typeof module!=='undefined' && typeof require==='function') ? require('./rules2026.js') : root.RetireRules;
const { pct, loanCap, hiMonthly, propTaxReal, compTaxReal, ownerTax, giftTaxCalc, retTax, hpMonthly } = RU;
const E = 10000; // 억 → 만원
function pmt(L,i,n){ return i===0? L/n : L*i/(1-Math.pow(1+i,-n)); }
function holdTax(p, houseReal, y, since, age){
  const pub = houseReal*pct(p.pubRatio), prop = propTaxReal(pub), hy = y-since;
  const credit = Math.min(0.8, (age>=70?0.4:age>=65?0.3:age>=60?0.2:0) + (hy>=15?0.5:hy>=10?0.4:hy>=5?0.2:0));
  const solo = compTaxReal(pub, RU.COMP_DED_SOLO, credit);
  let comp = solo, how = "단독 12억 공제";
  if(p.jointOn && y>=p.giftYear){ const s=p.share/100; const each = compTaxReal(pub*(1-s),RU.COMP_DED_JOINT,0)+compTaxReal(pub*s,RU.COMP_DED_JOINT,0);
    if(each<=solo){ comp=each; how="공동명의 각 9억 공제"; } else how="공동명의 1주택자 특례"; }
  return {pub, prop, comp, how, credit};
}
function loanCapMove(p, value){ return p.mvCap>0 ? p.mvCap : loanCap(value); }
// 입주권 단계 남은 부담 (분담금 중 아직 안 낸 몫 — 중도금 대출 포함)
function paidFrac(p,y){ return (y>=p.contractYear?0.15:0) + (y>=p.midPayYear?0.20:0); }
// 입주권 시가(매매가 기준 = 권리가액 + 그때까지 낸 분담금 + 프리미엄, 이주비는 빼지 않음 — 단순증여 평가)
// 이론값 = 입주 예상 시세를 그해로 할인 − 남은 분담금. 현재 시세(ticketNow)와의 차이는 입주까지 줄어든다고 봄
function ticketFund(p,y){ const burden=p.allot-p.appraisal; return p.newValue/Math.pow(1+pct(p.houseGrowth), p.moveInYear-y) - burden*(1-paidFrac(p,y)); }
function ticketEst(p,y){ const disc = p.ticketNow>0 ? ticketFund(p,2026)-p.ticketNow : 0; return ticketFund(p,y) - disc*Math.max(0,(p.moveInYear-y)/(p.moveInYear-2026)); }
function ticketValue(p,y){ return p.ticketOverride>0 ? p.ticketOverride : ticketEst(p,y); }
function giftBase(p){ return p.giftYear>=p.moveInYear ? p.newValue*Math.pow(1+pct(p.houseGrowth), p.giftYear-p.moveInYear) : ticketValue(p, p.giftYear); }
function autoShare(p){ const byGift = Math.floor((RU.SPOUSE_GIFT_DED - (p.giftBuffer||0))/giftBase(p)*100); const wf = wifeFund(p); return Math.max(1, Math.min(90, byGift, wf.maxShare)); }
// 아내 자금 점검: 입주권 단계 증여면 아내 지분만큼 분담금(계약금·중도금 자납·잔금·후불이자·입주 취득세)을 아내 돈으로 내야 함
// (아내 몫 중도금 대출은 아내 명의 잔금대출로 전환한다고 봄). 준공 후 증여면 증여 취득세만.
function wifeFund(p, shareOverride){
  const sv = (wifeFund._k===JSON.stringify(p)) ? wifeFund._sv : (wifeFund._sv = simulate(Object.assign({},p,{jointOn:false})).out.sv, wifeFund._k = JSON.stringify(p), wifeFund._sv);
  const burden = p.allot-p.appraisal, r = (1+pct(p.cashReal))*(1+pct(p.infl))-1, ws = p.wifeSaveShare/100;
  const endY = Math.max(p.giftYear, p.moveInYear);
  const husDebt = Math.max(0, p.unsecDebt-p.oldWifeDebt);
  const run = sh => { const P2=Object.assign({},p,{share:sh}), GI=giftInfo(P2), s=sh/100; let W=0, min=Infinity, minY=null, need=0, lent=0; const path={};
    for(let y=2027; y<=endY; y++){
      W *= 1+r;
      const rec = sv[y]; if(rec){ const wAdj = rec.adj.filter(a=>a[0].indexOf("아내")===0).reduce((t,a)=>t+a[1],0); W += (rec.total - wAdj)*ws + wAdj; }
      if(y===p.oldSaleYear){ W += p.oldPrice-p.oldJeonse-p.oldSaleCost-p.oldWifeDebt; if(p.husDebtMode!=="self") W -= husDebt; if(p.husDebtMode==="loan") lent = husDebt; }
      if(p.rentDeposit>0 && p.oldSaleYear<p.moveInYear){ if(y===p.oldSaleYear) W -= p.rentDeposit; if(y===p.moveInYear) W += p.rentDeposit; }
      if(lent>0 && y>p.oldSaleYear){ const r_ = Math.min(lent, p.husRepay); W += r_; lent -= r_; }
      const pay = [];
      if(y===p.giftYear) pay.push(GI.cost);
      if(!GI.post){
        if(y===p.contractYear && p.contractYear>p.giftYear) pay.push(s*burden*0.15);
        if(y===p.midPayYear && p.giftYear<p.midPayYear) pay.push(s*burden*0.20);
        if(y===p.moveInYear) pay.push(s*(burden*0.25 + p.midInterest + p.moveInAcq));
      }
      const pd = pay.reduce((a,b)=>a+b,0); W -= pd; need += pd; path[y]=W;
      if(pd>0 && W<min){ min=W; minY=y; }
    } return {need, min, minY, have: need+min, path}; };
  const cur = run(p.share);
  let lo=0, hi=90; for(let k=0;k<20;k++){ const m=(lo+hi)/2; if(run(m).min>=0) lo=m; else hi=m; }
  // path: 연도별 연말 아내 자금(명목) — 실제 아내 명의 잔액과 나란히 보여 주는 용도
  return {need:cur.need, min:cur.min, minY:cur.minY, ok:cur.min>=0, maxShare:Math.floor(lo), path:cur.path};
}
function giftInfo(p){
  const post = p.giftYear>=p.moveInYear;
  const mv = post ? p.newValue*Math.pow(1+pct(p.houseGrowth), p.giftYear-p.moveInYear) : ticketValue(p, p.giftYear);
  const gv = mv*p.share/100;
  const gtax = giftTaxCalc(gv-RU.SPOUSE_GIFT_DED);
  return {post, mv, gv, gtax, acq: gv*0.04, cost: gv*0.04+gtax, maxShare: Math.min(90, Math.floor(RU.SPOUSE_GIFT_DED/mv*100)), est: !post && !(p.ticketOverride>0)};
}
function liveYears(p, saleYear){ const end = (p.moveMode==="A") ? Math.min(saleYear, p.move2Year) : saleYear; return Math.max(0, end-p.moveInYear); }
// carry: 배우자 이월과세(소득세법 97조의2) 적용 — 증여 후 10년 안에 팔면서 1세대1주택 비과세 대상이 아닐 때
function within10(p, saleYear){ return saleYear - p.giftYear <= 10; }
function cgt(p, sale, saleYear, joint, carry){
  const burden = p.allot-p.appraisal, refund = p.appraisal*(p.ratioFinal-100)/100;
  const orig = p.oldHomeCost, post = burden-refund+p.moveInAcq;
  const live = liveYears(p, saleYear), hold = saleYear-p.holdFrom;
  if(joint && saleYear < p.giftYear) joint = false;
  if(carry===undefined) carry = !!p.carryOver && within10(p, saleYear);
  if(!joint) return ownerTax(sale-(orig+post), hold, live, sale, p.taxRegime);
  const s = p.share/100, gv = giftInfo(p).gv;
  const hCost = (orig+post)*(1-s);
  // 아내 취득가 = 증여가액 + 증여 취득세 + (입주권 단계면) 아내가 낸 남은 분담금 몫 — 이주비 상환은 대출 상환이라 제외
  const wCost = gv*1.04 + (p.giftYear<p.moveInYear ? s*(burden*(1-paidFrac(p,p.giftYear)) - refund + p.moveInAcq) : 0);
  // 장특공 보유기간: 관리처분인가 뒤 입주권을 증여받으면 신축 준공(사용승인)일부터 — 비과세 보유요건은 같은 세대라 통산
  const wHold = Math.max(saleYear-Math.max(p.giftYear,p.moveInYear),0);
  const hTax = ownerTax(sale*(1-s)-hCost, hold, live, sale, p.taxRegime);
  const wTax = ownerTax(sale*s-wCost, wHold, live, sale, p.taxRegime, hold);   // 같은 세대 배우자 증여 → 비과세 보유기간은 통산
  if(carry){ // 이월과세: 아내 몫 취득가액·보유기간을 남편 것으로, 낸 증여세는 필요경비 / 이월과세 세액이 더 적으면 적용 배제(97조의2③)
    const wCarry = ownerTax(sale*s - (orig+post)*s - giftInfo(p).gtax, hold, live, sale, p.taxRegime);
    return hTax + Math.max(wCarry, wTax);
  }
  return hTax + wTax;
}

function babyFlows(p){
  // 연도별 저축 변화(명목≈현재 수준): 휴직 급여 − 줄어든 세후 월급 + 0~1세 지원금 − 추가 양육비
  const res={}; const add=(y,k,v)=>{ res[y]=res[y]||{wife:0,hus:0,gov:0,cost:0}; res[y][k]+=v; };
  const wNet = p.wifeSalary*0.82/12, hNet = (p.meSev/(2026+11/12-p.hireMe))*0.8;
  const caps66=[250,250,300,350,400,450], cap=(k,both)=> both&&k<=6? caps66[k-1] : (k<=3?250:(k<=6?200:160));
  [[p.birth1Year,1],[p.birth2Year,2]].slice(0,p.kids).forEach(([by,ord])=>{
    let y=by, m=p.birthMonth; const step=()=>{ m++; if(m>12){m=1;y++;} };
    const both = p.husLeave>0;
    // 출산휴가 3개월 (앞 2개월 유급, 3번째 달 고용보험 상한 220)
    for(let i=0;i<3;i++){ if(i===2) add(y,"wife",Math.min(220,p.wifeSalary/12)-wNet); step(); }
    // 육아휴직 (부부 같은 시기에 시작한다고 가정)
    const y0=y, m0=m;
    for(let k=1;k<=p.wifeLeave;k++){ add(y,"wife",Math.min(cap(k,both),p.wifeSalary/12*(k<=6?1:0.8))-wNet); step(); }
    y=y0; m=m0;
    for(let k=1;k<=p.husLeave;k++){ add(y,"hus",cap(k,true)-hNet); step(); }
    // 0~1세 지원금·양육비
    y=by; m=p.birthMonth;
    add(by,"gov", p.benefitRegime==="current" ? (ord===1?200:300) : (ord===1?1000:1200));
    for(let a=0;a<24;a++){ add(y,"gov", p.benefitRegime==="current" ? (a<12?100:50) : 50); add(y,"cost",-p.babyCost); step(); }
  });
  return res;
}
function giftFlow(p,y){
  let t=0; [p.birth1Year,p.birth2Year].slice(0,p.kids).forEach(b=>{
    for(let k=0;k<p.giftRounds;k++){ const A=k<2?2000:5000, st=b+10*k;
      if(p.giftMethod==="lump"){ if(y===st) t+=A; }
      else if(y>=st && y<st+10) t+=A*1.14/10;
    } });
  return t;
}
// 갈아탈 때 부족분을 없애려면 입주 연도부터 저축(연)을 얼마로 해야 하나 — null이면 연 3억으로도 불가
function reqSaveForMove(p, actuals){
  if(p.moveMode!=="B" || simulate(p,null,actuals).buyShort<=0) return 0;
  let lo=p.saveAfter, hi=30000; if(simulate(p,{saveAfter:hi},actuals).buyShort>0) return null;
  for(let k=0;k<30;k++){ const m=(lo+hi)/2; if(simulate(p,{saveAfter:m},actuals).buyShort>0) lo=m; else hi=m; }
  return Math.ceil(hi/100)*100;
}
function newPriceOf(p){ return p.newValue*Math.pow(1+pct(p.houseGrowth), p.move2Year-p.moveInYear) + p.newPremium; }
// 이사 전 증액 저축: 입주 연도~이사 전년에 매년 같은 금액(명목)을 더 모아 매수 부족을 0으로
function boostFor(p, actuals){ if(p.moveMode!=="B") return 0; if(simulate(p,{_boost:0},actuals).buyShort<=0) return 0;
  let lo=0, hi=40000; if(simulate(p,{_boost:hi},actuals).buyShort>0) return hi;
  for(let k=0;k<26;k++){ const m=(lo+hi)/2; if(simulate(p,{_boost:m},actuals).buyShort>0) lo=m; else hi=m; } return Math.ceil(hi/100)*100; }
function simulate(Pp, overrides, actuals){
  const p = Object.assign({}, Pp, overrides||{});
  if(p.saveBoostOn && p._boost===undefined){ const k=JSON.stringify(p)+(actuals?JSON.stringify(actuals):""); const C=boostFor.cache||(boostFor.cache=new Map());
    if(C.has(k)) p._boost=C.get(k); else { p._boost = boostFor(p, actuals); if(C.size>400) C.clear(); C.set(k,p._boost); } }
  p.newPrice = newPriceOf(p);
  const pi = pct(p.infl), defl = y => Math.pow(1+pi, y-2026);
  const nom = r => (1+pct(r))*(1+pi)-1;
  const R = p.birthYear+p.retireMe, WR = p.birthYear+p.retireWife, endY = p.birthYear+p.endAge;
  const moveY = p.moveInYear, penY = p.birthYear+p.penAge;
  const burden = p.allot-p.appraisal;
  const tenMe0 = 2026+11/12-p.hireMe, W0 = p.meSev/tenMe0;
  const wMe = y => { let w=W0; for(let t=2027;t<=y;t++){ if(t<p.jumpYear) w*=1+pct(p.gPre); else if(t===p.jumpYear) w*=1+pct(p.jump); else w*=1+pct(p.gPost);} return w; };
  const wWife = y => (p.wifeSalary/12)*Math.pow(1+pct(p.gWife), y-2026);
  const tenMe = y => y+0.92-p.hireMe, tenWife = y => y+0.92-p.hireWife;
  const BF = babyFlows(p);
  let houseSince = p.moveInYear; let F = p.liquid0, mort = 0, mortI = pct(p.mortRate), mortN = p.mortYears, mortPmt = 0, house = 0, unsec = p.unsecDebt;
  // 퇴직연금 계좌 (이연퇴직소득 원금 prin + 운용수익 earn), 명목
  const IRP = { me:{prin:0,earn:0,rate:0,k:0,ten:0}, w:{prin:0,earn:0,rate:0,k:0,ten:0} };
  const bal = b => b.prin+b.earn;
  const out = {F:[],RA:[],house:[],mort:[],hdebt:[],need:[],pen:[],wd:[],short:[],div:[],prin:[],irp:[],hinc:[],events:[],sv:{},cev:[],tx:{},hiA:[0],ptA:[0]};
  const cev = (y,t,v,a,k) => out.cev.push({y,t,v,a,k});
  let retTaxPaid = 0, retTaxLump = 0, giftTotal = 0, settle = null, moveCap = 0, atRetireNom = 0, minCash = {v:F,y:2026}, moveLoan = 0, moveLoanPmt = 0, capHit = false, depleteAge = null, taxPaid = null, buyLoan=0, buyCapHit=false, buyShort=0, moveBreak=null, cred=0, credPmt=0, buyCredit=0, dsExtraFirst=0, dsExtraTot=0;
  // 은퇴 후 집 활용
  let hsTaxSolo=0, netDep=0, hpPay=0, hpLoan=0, hpJoinY=null, hpElig=null, hsDone=false, hsSkip=false, hsCash=null, hsTax=0, hsSale=0, hsIncReal=null;
  const ev = (y,t,k) => out.events.push({y,t,k});
  const push = () => { out.F.push(F); out.RA.push(bal(IRP.me)+bal(IRP.w)); out.house.push(house); out.mort.push(mort+cred); out.hdebt.push(netDep + Math.min(hpLoan, house)); };
  // actuals = { years:{연도:{F, RA, mort, unsec}}, done:[이미 일어난 이벤트 키] } — 없으면 예전 결과와 똑같다
  //  F: 금융자산(보증금·우리사주 제외) · RA: DC 전환 뒤 본인 DC·IRP 잔액(원금/운용수익 비율 유지)
  //  mort: 입주 뒤 주담대 잔액 · unsec: 기존 집 매도 전 무담보 부채 잔액. 이주비·중도금 대출은 공식대로 둔다
  const AY = (actuals&&actuals.years)||{}, DONE = new Set((actuals&&actuals.done)||[]);
  const applyActual = y => { const a = AY[y]; if(!a) return;
    if(a.F!=null) F = a.F;
    if(a.RA!=null && p.dcYear && y>=p.dcYear && y<R){ const b=IRP.me, t=bal(b); if(t>0){ const k=a.RA/t; b.prin*=k; b.earn*=k; } else b.prin=a.RA; }
    if(a.mort!=null && y>=moveY && mort>0) mort = a.mort;
    if(a.unsec!=null && y<p.oldSaleYear) unsec = a.unsec;
  };
  applyActual(2026);
  push(); ["need","pen","wd","short","div","prin","irp","hinc"].forEach(k=>out[k].push(0));
  // 일시금 수령: 원금은 퇴직소득세 전액, 운용수익은 기타소득세 16.5%
  const lumpOut = (b, y) => { const t = b.prin*b.rate + b.earn*0.165; retTaxPaid += t/defl(y); const net = bal(b)-t; b.prin=0; b.earn=0; return net; };
  const setRate = (b, ten, y) => { b.ten=ten; b.rate = b.prin>0 ? retTax(b.prin/defl(y), ten)/(b.prin/defl(y)) : 0; retTaxLump += b.prin*b.rate/defl(y); };
  // 연금 수령: 원금은 퇴직소득세율×70%(10년차까지)/60%, 운용수익은 나이별 연금소득세(연 1,500만원 초과분 16.5%)
  const pensionOut = (b, W, y, age, extra) => {
    const wp = Math.min(W, b.prin), we = W - wp;
    const tp = wp*b.rate*(b.k<=10?0.7:0.6);
    const er = age<70?0.055:(age<80?0.044:0.033);
    const te = extra ? we*0.165 : we*er;
    b.prin -= wp; b.earn -= we; retTaxPaid += (tp+te)/defl(y);
    return W - tp - te;
  };
  const limitOf = b => b.k<=10 ? bal(b)/(11-b.k)*1.2 : Infinity;
  for(let y=2027;y<=2097;y++){
    const working = y<R, age = y-p.birthYear;
    const rF = y<=moveY ? nom(p.cashReal) : (p.moveMode==="B" && y<=p.move2Year ? nom(p.rMove) : (working ? nom(p.rAcc) : nom(p.rRet)));
    const Fprev = F;
    F *= 1+(F<0 ? pct(p.creditRate) : rF);   // 현금이 마이너스면 그만큼 빌린 것으로 보고 신용대출 금리를 적용
    if(!working && p.taxDrag && F>0) F -= Math.max(Fprev,0)*pct(p.divYield)*0.154;
    const rI = working ? nom(p.rDC) : nom(p.rRet);
    for(const b of [IRP.me, IRP.w]){ const g = bal(b)*rI; b.earn += g; }
    if(house>0) house *= 1+pct(p.houseGrowth + (hsDone && p.hsMode==="down" ? p.smallGap : 0));
    let s = 0;
    if(y<=p.save1End) s = p.save2728; else if(y<moveY) s = p.save2932;
    else if(y<WR) s = p.saveAfter*Math.pow(1+pct(p.saveGrowth), y-p.moveInYear);
    else if(y<R) s = p.saveAfterWife;
    const svRec = {base:s, adj:[]};
    if(p.moveMode==="B" && y>p.move2Year && y<R){ const ex = mortPmt + (cred>0?credPmt:0) - moveLoanPmt; if(ex>0){ s -= ex; dsExtraTot += ex; if(!dsExtraFirst) dsExtraFirst = ex; svRec.adj.push([p.creditMethod==="bullet"?"갈아탄 뒤 늘어난 대출 이자":"갈아탄 뒤 늘어난 대출 원리금 (신용대출 등)", -ex]); } }
    if(cred>0){ cred = Math.max(0, cred*(1+pct(p.creditRate)) - credPmt); }
    const gf = giftFlow(p,y); giftTotal += gf; if(p.giftFunding==="saving"){ s -= gf; if(gf>0) svRec.adj.push(["자녀 증여", -gf]); }
    if(BF[y]){ const b=BF[y]; s += b.wife+b.hus+b.gov+b.cost;
      if(b.wife) svRec.adj.push(["아내 출산·육아휴직 소득 변화", b.wife]); if(b.hus) svRec.adj.push(["남편 육아휴직 소득 변화", b.hus]);
      if(b.gov) svRec.adj.push(["출산·양육 지원금", b.gov]); if(b.cost) svRec.adj.push(["추가 양육비", b.cost]); }
    if(p.rentDeposit>0 && p.oldSaleYear<moveY && y>=p.oldSaleYear && y<=moveY){ const frac = y===p.oldSaleYear ? 4/12 : (y===moveY ? 0.5 : 1); const rs = p.rentDeposit*pct(p.rentConv)*frac; if(rs>0){ s += rs; svRec.adj.push(["월세 보증금 증액으로 줄어든 월세", rs]); } }
    if(p.saveBoostOn && p._boost>0 && p.moveMode==="B" && y>=p.moveInYear && y<p.move2Year){ s += p._boost; svRec.adj.push(["학군 이사 자금 — 이사 전까지 증액 저축", p._boost]); }
    const tx = {ptax:0, hi:0}; out.tx[y] = tx;
    if(p.propTaxOn && house>0){ const ht = holdTax(p, house/defl(y), y, houseSince, age); Object.assign(tx,{pub:ht.pub, prop:ht.prop, comp:ht.comp, how:ht.how, credit:ht.credit}); tx.ptax = (ht.prop+ht.comp)*defl(y); }
    const finGenPP = Math.max(Fprev,0)*pct(p.divYield)*(1-pct(p.shelterPct))/2/defl(y);   // 일반계좌 배당·이자, 1인당 (부부 반반), 실질
    tx.finPP = finGenPP; tx.finCount = finGenPP>RU.FIN_INC_LINE;
    if(p.hiOn && y>=WR && y<R){   // 아내만 은퇴: 남편 직장 피부양자 판정 (아내 국민연금 개시 전)
      const wShare = (p.jointOn && y>=p.giftYear) ? p.share/100 : 0;
      const wBase = house/defl(y)*pct(p.pubRatio)*pct(p.hiFmv)*wShare, wInc = (finGenPP>RU.FIN_INC_LINE?finGenPP:0);
      const dep = wInc<=RU.DEP.inc && (wBase<=RU.DEP.base || (wBase<=RU.DEP.base2 && wInc<=RU.DEP.inc2));
      tx.wifeDep = dep; tx.wifeBase = wBase;
      if(!dep){ const h = hiMonthly(p, wInc, wBase); tx.hi = h.total*12*defl(y); tx.hiD = h; }
    }
    if(y<R && tx.ptax>0 && p.propTaxWork){ s -= tx.ptax; svRec.adj.push(["보유세 (재산세·종부세)", -tx.ptax]); }
    if(y<R && tx.hi>0){ s -= tx.hi; svRec.adj.push(["아내 지역 건보료 (피부양자 탈락)", -tx.hi]); }
    if(y<R){ svRec.total = s; out.sv[y] = svRec; }
    F += s;
    if(y===p.stockYear && !DONE.has("stock")){ F += p.stock; if(p.stock) cev(y,"우리사주 매도",p.stock,0,"stock"); }
    if(unsec>0 && y>=p.unsecFrom) F -= unsec*pct(p.unsecRate);
    if(y===p.oldSaleYear){ if(!DONE.has("oldSale")){ F += p.oldPrice-p.oldJeonse-p.oldSaleCost; cev(y,"기존 집 매도 (전세금 반환·부채 상환 후)",p.oldPrice-p.oldJeonse-p.oldSaleCost-unsec,0,"oldSale"); F -= unsec; } unsec = 0; ev(y,"기존 집 매도","pc"); }
    if(p.rentDeposit>0 && p.oldSaleYear<moveY){
      if(y===p.oldSaleYear && !DONE.has("depOut")){ F -= p.rentDeposit; cev(y,"월세 보증금에 보탬 (기존 집 대금에서)",-p.rentDeposit,0,"depOut"); }
      if(y===moveY && !DONE.has("depIn")){ F += p.rentDeposit; cev(y,"월세 보증금 돌려받음 (입주 이사)",p.rentDeposit,0,"depIn"); }
    }
    if(y===p.contractYear){ if(!DONE.has("contract")){ F -= burden*0.15; cev(y,"조합원 계약금 (15%)",-burden*0.15,0,"contract"); } ev(y,"계약금","c"); }
    if(y===p.midPayYear){ if(!DONE.has("midPay")){ F -= burden*0.20; cev(y,"중도금 자납 (20%)",-burden*0.20,0,"midPay"); } ev(y,"중도금 자납","m"); }
    if(p.jointOn && y===p.giftYear){ if(!DONE.has("gift")){ F -= giftInfo(p).cost; cev(y,"아내 지분 증여 (취득세·증여세)",-giftInfo(p).cost,0,"gift"); } ev(y,"아내 지분 증여","g"); }
    if(y===moveY){
      house = p.newValue; houseSince = p.moveInYear;
      const need = burden*0.25 + p.relocLoan + burden*0.40 + p.midInterest + p.moveInAcq;
      const avail = Math.max(0, F-1000);
      const cap = p.capOverride>0 ? p.capOverride : loanCap(house);
      let L = Math.max(0, need-avail); if(L>cap){ L=cap; capHit=true; }
      moveCap = cap; settle = {bal:burden*0.25, migr:p.relocLoan, midLoan:burden*0.40, midInt:p.midInterest, acq:p.moveInAcq, need, cash:Math.min(avail,need), loan:L, cap, short:Math.max(0, need-L-avail)};
      F -= need-L; cev(y,"입주 정산 (잔금대출 {a} 받은 뒤)",-(need-L),L); mort = L; mortPmt = pmt(L,mortI,mortN); moveLoan = L; moveLoanPmt = mortPmt;
      ev(y,"입주·잔금대출","in");
    }
    if(y<=moveY && F<minCash.v) minCash = {v:F,y};
    if(y===p.refundYear && !DONE.has("refund")){ const rf=p.appraisal*(p.ratioFinal-100)/100; F += rf; if(rf) cev(y, rf>0?"재개발 청산 환급":"재개발 추가 분담",rf,0,"refund"); }
    if(mort>0 && y>moveY){ mort = Math.max(0, mort*(1+mortI)-mortPmt); }
    if(p.moveMode==="B" && y===p.move2Year && house>0){
      const sale = house, tax = cgt(p, sale, y, p.jointOn);
      taxPaid = tax;
      const mvIn = sale - mort - tax - sale*0.005;
      moveBreak = {cash:F, sale, mort, tax, fee:sale*0.005, price:p.newPrice, acq:p.newPrice*0.04, loan:p.newLoan};
      F += mvIn;
      const cap = loanCapMove(p, p.newPrice), mL = Math.min(p.newLoan, cap); buyCredit = p.newLoan - mL; buyLoan = mL; buyCapHit = buyCredit>0;
      F -= p.newPrice*1.04 - p.newLoan;
      mort = mL; mortPmt = pmt(mL, mortI, mortN); house = p.newPrice; houseSince = y;
      cred = buyCredit; credPmt = buyCredit>0 ? (p.creditMethod==="bullet" ? buyCredit*pct(p.creditRate) : pmt(buyCredit, pct(p.creditRate), p.creditYears)) : 0;
      cev(y,"학군지 이사 (매도·매수·세금, 대출 {a} 포함)", mvIn-(p.newPrice*1.04-p.newLoan), p.newLoan);
      buyShort = F<0 ? -F : 0;
      ev(y,"갈아타기","mv");
    }
    if(p.moveMode==="A" && y===p.move2Year) ev(y,"학군지 전세 이사","mv");
    // 은퇴 후 집 활용: 다운사이징 / 반전세 스왑
    const jr=pct(p.jeonseRatio), sr=p.smallRatio/100;
    const swapNet = v => v*jr*pct(p.depositPct) - v*sr*jr;   // 받은 보증금 − 내가 낸 전세금
    if(y===p.hsYear && p.hsMode!=="keep" && house>0){
      if(p.moveMode==="B" && y<=p.move2Year) hsSkip=true;
      else if(p.hsMode==="down"){
        const sale=house; hsSale=sale;
        let tax; if(p.moveMode==="B"){ const hy=y-p.move2Year, gain=sale-p.newPrice*1.04;
          hsTaxSolo = ownerTax(gain, hy, hy, sale, p.taxRegime);
          if(p.jointOn && p.giftYear<=p.move2Year){ const sh=p.share/100; tax = ownerTax(gain*(1-sh), hy, hy, sale, p.taxRegime) + ownerTax(gain*sh, hy, hy, sale, p.taxRegime); }
          else tax = hsTaxSolo; }
        else { tax=cgt(p,sale,y,p.jointOn); hsTaxSolo=cgt(p,sale,y,false); }
        hsTax=tax; const small=sale*sr;
        const cash = sale - mort - tax - sale*0.005 - small*1.04;
        F += cash; cev(y,"작은 집으로 이사 (매도·매수·세금·주담대 정리)",cash);
        if(cred>0){ F -= cred; cev(y,"신용대출 원금 상환",-cred); }
        hsCash=(cash-cred)/defl(y); cred=0; mort=0; mortPmt=0; house=small; houseSince=y; hsDone=true; ev(y,"작은 집으로 이사","hs");
      } else {
        hsSale=house; const nd=swapNet(house), cost=(house*jr+house*sr*jr)*0.004;
        F += nd-cost; cev(y,"반전세 스왑 (보증금 차액)",nd-cost); netDep=nd; hsCash=(nd-cost)/defl(y); hsDone=true; ev(y,"반전세 주고 이사","hs");
      }
    } else if(hsDone && p.hsMode==="swap"){ const nd=swapNet(house); F += nd-netDep; netDep=nd; }
    let hinc=0;
    if(hsDone && p.hsMode==="swap") hinc += house*jr*(1-pct(p.depositPct))*pct(p.convRate)*(1-pct(p.rentTax));
    if(p.hpOn && !hpJoinY && hpElig!==false && p.hsMode!=="swap" && age>=p.hpAge && (p.hsMode==="keep"||hsDone||hsSkip) && house>0){
      hpElig = house*0.7/defl(y) <= RU.HP_LIMIT;
      if(hpElig){ hpPay = hpMonthly(age, house/defl(y)/E)*defl(y); hpLoan = house*0.01; hpJoinY=y; ev(y,"주택연금 가입","hp"); }
    }
    if(hpPay>0){ hinc += hpPay*12; hpLoan = hpLoan*1.055 + hpPay*12; }
    if(hinc>0 && hsIncReal===null) hsIncReal = hinc/defl(y);
    if(y<R) F += hinc;
    // 퇴직금 적립
    if(p.dcYear && y===p.dcYear && y<R) IRP.me.prin += wMe(y)*tenMe(y)*defl(y);
    if(p.dcYear && y>p.dcYear && y<R) IRP.me.prin += wMe(y)*defl(y);
    if(y===WR){ IRP.w.prin += wWife(y)*tenWife(y)*defl(y); setRate(IRP.w, tenWife(y), y); ev(y,"아내 은퇴","wr");
      if(p.retMethod==="lump") F += lumpOut(IRP.w, y); }
    let need=0, pen=0, wd=0, short=0, divU=0, prin=0, irpNet=0;
    if(y===R){
      if(!p.dcYear || p.dcYear>=R) IRP.me.prin += wMe(y)*tenMe(y)*defl(y);
      setRate(IRP.me, tenMe(y), y);
      if(p.retMethod==="lump"){ F += lumpOut(IRP.me, y); F += lumpOut(IRP.w, y); }
      if(mort>0){ cev(y,"은퇴 때 남은 주담대 상환",-mort); F -= mort; mort = 0; }
      if(cred>0){ cev(y,"은퇴 때 남은 신용대출 상환",-cred); F -= cred; cred = 0; }
      atRetireNom = F + bal(IRP.me) + bal(IRP.w);
      ev(y,"본인 은퇴","r");
    }
    if(y>=R){
      need = (age>=p.lateAge? p.lateMonthly : p.goalMonthly)*12*(1+pct(p.buffer))*defl(y);
      const frac = y<penY?0:(y===penY?0.25:1);
      pen = (p.penMe+p.penWife)*12*frac*defl(y);
      // 계획된 퇴직연금 수령
      for(const b of [IRP.me, IRP.w]){ if(bal(b)<=1) continue; b.k += 1;
        b.lim = limitOf(b); let W = Math.min(bal(b)/Math.max(1, p.payYears-(b.k-1)), b.lim);
        const wp = Math.min(W, b.prin); W = wp + Math.min(W-wp, 1500*defl(y));   // 운용수익은 연 1,500만원(현재가치) 이내로 받아 저율과세 유지
        b.used = W; irpNet += pensionOut(b, W, y, age, false); }
      if(p.hiOn){ const pubPen = pen/defl(y), priv = p.privPenHI ? irpNet/defl(y)*0.5 : 0;
        const inc = (tx.finCount? tx.finPP*2 : 0) + pubPen*0.5 + priv + (hinc>0 && p.hsMode==="swap" ? hinc/defl(y) : 0);
        const base = house/defl(y)*pct(p.pubRatio)*pct(p.hiFmv);
        const h = hiMonthly(p, inc, base); tx.hi = h.total*12*defl(y); tx.hiD = h; tx.hiBase = base; tx.hiInc = inc; }
      need += tx.hi + tx.ptax; tx.need = need;
      let req = need - pen - irpNet - hinc;
      if(req<0){ F += -req; req = 0; }
      wd = Math.min(req, Math.max(F,0)); F -= wd; let rem = req-wd;
      // 금융자산이 바닥나면 퇴직연금 추가 인출 (한도 내 연금 → 초과 시 연금외수령)
      for(const b of [IRP.me, IRP.w]){ if(rem<=1 || bal(b)<=1) continue;
        const room = Math.max(0, (b.lim||Infinity) - (b.used||0)); const W = Math.min(bal(b), room, rem*1.1);
        if(W>0){ const net = pensionOut(b, W, y, age, true); b.used=(b.used||0)+W; irpNet += net; rem -= net; }
        if(rem>1 && bal(b)>1){ const W2=Math.min(bal(b), rem*1.3); const wp=Math.min(W2,b.prin), we=W2-wp; const t=wp*b.rate+we*0.165; b.prin-=wp; b.earn-=we; retTaxPaid+=t/defl(y); irpNet+=W2-t; rem-=W2-t; } }
      short = Math.max(0, rem);
      const divAvail = Math.max(Fprev,0)*pct(p.divYield);
      divU = Math.min(wd, divAvail); prin = wd-divU;
      // 계획 종료 나이 뒤의 고갈은 세지 않는다 (시뮬레이션은 2097년까지 돌아 출생 연도에 따라 100세를 넘길 수 있음)
      if(short>1 && depleteAge===null && age<=p.endAge) depleteAge = age;
    }
    if(y===penY) ev(y,"국민연금 개시","pen");
    applyActual(y);
    push(); out.hinc.push(y>=R?hinc:0); out.hiA.push(tx.hi||0); out.ptA.push(tx.ptax||0); out.need.push(need); out.pen.push(pen); out.wd.push(wd); out.short.push(short); out.div.push(divU); out.prin.push(prin); out.irp.push(irpNet);
  }
  const idx = y => y-2026;
  return {boost: p.saveBoostOn ? (p._boost||0) : 0, p, out, R, WR, endY, defl, minCash, moveCap, giftTotal, settle, retTaxPaid, retTaxLump, moveLoan, moveLoanPmt, capHit, depleteAge, taxPaid, buyLoan, buyCapHit, buyShort, moveBreak, buyCap: p.moveMode==="B"? loanCapMove(p,p.newPrice):0, buyCredit, credPmt, dsExtraFirst, dsExtraTot,
    hsTaxSolo, netDep, hpPay, hpJoinY, hpElig, hsDone, hsSkip, hsCash, hsTax, hsSale, hsIncReal,
    nwEnd: (Math.max(out.F[idx(endY)],0)+out.RA[idx(endY)]+out.house[idx(endY)]-out.mort[idx(endY)]-out.hdebt[idx(endY)])/defl(endY),
    houseEnd: (out.house[idx(endY)]-out.hdebt[idx(endY)])/defl(endY),
    goalAgeEff: Math.min(p.goalAge, p.endAge),
    atGoal: (depleteAge && depleteAge<=Math.min(p.goalAge,p.endAge)) ? 0 : (Math.max(out.F[idx(p.birthYear+Math.min(p.goalAge,p.endAge))],0)+out.RA[idx(p.birthYear+Math.min(p.goalAge,p.endAge))])/defl(p.birthYear+Math.min(p.goalAge,p.endAge)),
    atRetire: atRetireNom/defl(R), atEnd: (Math.max(out.F[idx(endY)],0)+out.RA[idx(endY)])/defl(endY)};
}
function finalReal(p, rAcc, actuals){ const s = simulate(p,{rAcc},actuals); return s.depleteAge? -1e9 + s.depleteAge*1e6 : s.atGoal; }
function requiredReturn(p, actuals){
  const target = p.legacyGoal;
  let lo=-2, hi=15;
  if(finalReal(p,hi,actuals) < target) return null;
  if(finalReal(p,lo,actuals) >= target) return lo;
  for(let k=0;k<40;k++){ const m=(lo+hi)/2; if(finalReal(p,m,actuals)>=target) hi=m; else lo=m; }
  return hi;
}
const ENGINE = { E, pct, pmt, simulate, requiredReturn, reqSaveForMove, boostFor, wifeFund, autoShare, giftInfo, giftBase, ticketEst, ticketValue,
  cgt, ownerTax, liveYears, within10, babyFlows, giftFlow, holdTax, hiMonthly, newPriceOf, loanCapMove, retTax, paidFrac };
root.RetireEngine = ENGINE;
if(typeof module!=='undefined') module.exports = ENGINE;
})(typeof window!=='undefined' ? window : globalThis);
