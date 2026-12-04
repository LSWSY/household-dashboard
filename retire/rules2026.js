/* 은퇴 로드맵 — 2026년 제도값 (세율표·보험료율·대출 규제·주택연금 표)
   해마다 바뀌는 값만 모았습니다. 금액 단위는 만원(실질, 2026년 기준), 기준금액은 물가만큼 오른다고 가정합니다.
   계산식은 원본 시뮬레이터와 같은 순서로 두어야 결과가 소수점까지 같습니다. */
(function(root){
  'use strict';
  const pct = x => x/100;

  // 주담대 한도 (2025.10.15 대책): 시세 15억 이하 6억 · 25억 이하 4억 · 초과 2억, LTV 40%
  const LOAN_TIERS = [[150000,60000],[250000,40000],[Infinity,20000]], LOAN_LTV = 0.4;
  function loanCap(value){ let tier = 0; for(const [ub,cap] of LOAN_TIERS){ if(value<=ub){ tier = cap; break; } } return Math.min(tier, value*LOAN_LTV); }

  // 건강보험 지역가입자 재산 60등급 (과표 상한 만원, 점수)
  const PROP_GRADES=[[450,22],[900,44],[1350,66],[1800,97],[2250,122],[2700,146],[3150,171],[3600,195],[4050,219],[4500,244],[5020,268],[5590,294],[6220,320],[6930,344],[7710,365],[8590,386],[9570,412],[10700,439],[11900,465],[13300,490],[14800,516],[16400,535],[18300,559],[20400,586],[22700,611],[25300,637],[28100,659],[31300,681],[34900,706],[38800,731],[43200,757],[48100,785],[53600,812],[59700,841],[66500,881],[74000,921],[82400,961],[91800,1001],[103000,1041],[114000,1091],[127000,1141],[142000,1191],[158000,1241],[176000,1291],[196000,1341],[218000,1391],[242000,1451],[270000,1511],[300000,1571],[330000,1641],[363000,1711],[399300,1781],[439230,1851],[483153,1921],[531468,1991],[584615,2061],[643077,2131],[707385,2201],[778124,2271]];
  const PROP_TOP_SCORE = 2341;
  function propScore(base){ if(base<=0) return 0; for(const [ub,pt] of PROP_GRADES) if(base<=ub) return pt; return PROP_TOP_SCORE; }

  // 건강보험료 (2026): 보험료율 7.19%, 재산 점수당 211.5원, 장기요양 0.9448%, 최저 2.016만원, 재산 기본공제 1억
  const HI = { rate:0.0719, perPoint:211.5, ltc:0.9448, ltcBase:7.19, min:2.016, propDed:10000 };
  // 피부양자: 소득 2,000만 이하 + 재산 과표 5.4억 이하 (소득 1,000만 이하면 9억 이하)
  const DEP = { inc:2000, base:54000, base2:90000, inc2:1000 };
  // 금융소득(이자·배당) 1인 연 1,000만 초과 시 전액 건보 소득
  const FIN_INC_LINE = 1000;
  // 지역가입자 월 보험료(실질 만원): 소득 정률 + 재산(과표−1억 → 60등급 점수)
  function hiMonthly(p, incomeYr, propBase){ const k = pct(p.hiRate)/HI.rate; const inc = incomeYr/12*pct(p.hiRate); const prop = propScore(propBase-HI.propDed)*HI.perPoint*k/10000; const base = Math.max(inc+prop, HI.min*k); return {inc, prop, ltc: base*HI.ltc/HI.ltcBase, total: base*(1+HI.ltc/HI.ltcBase)}; }

  // 재산세 (1주택 공정시장가액비율 45%) + 지방교육세 20% + 도시지역분 0.14%
  const PROP_TAX = { fmv:0.45, edu:1.2, city:0.0014 };
  function propTaxReal(pub){ const b=pub*PROP_TAX.fmv; const t = b<=6000? b*0.001 : b<=15000? 6+(b-6000)*0.0015 : b<=30000? 19.5+(b-15000)*0.0025 : 57+(b-30000)*0.004; return t*PROP_TAX.edu + b*PROP_TAX.city; }
  // 종부세: (공시가격−공제)×60%, 누진 − 재산세 중복분(과표×0.3%) + 농특세 20%
  const COMP_BRACKETS = [[30000,.005],[60000,.007],[120000,.01],[250000,.013],[500000,.015],[940000,.02],[Infinity,.027]];
  const COMP_DED_SOLO = 120000, COMP_DED_JOINT = 90000;
  function compRateTax(t){ let tax=0, prev=0; for(const [ub,r] of COMP_BRACKETS){ if(t>prev) tax += (Math.min(t,ub)-prev)*r; prev=ub; } return tax; }
  function compTaxReal(pub, ded, credit){ const base=Math.max(0,(pub-ded)*0.6); if(base<=0) return 0; return Math.max(0, compRateTax(base) - base*0.003)*(1-credit)*1.2; }

  // 종합소득세 누진 (상한, 세율, 누진공제)
  const INCOME_BRACKETS = [[1400,.06,0],[5000,.15,126],[8800,.24,576],[15000,.35,1544],[30000,.38,1994],[50000,.40,2594],[100000,.42,3594],[1e12,.45,6594]];
  function incomeTax(x){ for(const [lim,r,d] of INCOME_BRACKETS){ if(x<=lim) return Math.max(x*r-d,0); } }
  // 1세대1주택 고가주택 양도세: 12억 초과분 과세, 개편안 장특공 공제 10억 한도, 기본공제 250만
  const HIGH_PRICE = 120000, LTCG_CAP_NEW = 100000, CGT_BASIC = 250;
  function ownerTax(gain, holdY, liveY, sale, regime, holdHH){
    if(gain<=0) return 0;
    let taxable, rate;
    if(liveY>=2 && (holdHH!=null?holdHH:holdY)>=2){
      taxable = sale>HIGH_PRICE ? gain*(sale-HIGH_PRICE)/sale : 0;
      rate = regime==="new" ? Math.min(0.08*liveY,0.8) : (holdY>=3&&liveY>=2 ? Math.min(0.04*holdY,0.4)+Math.min(0.04*liveY,0.4) : Math.min(0.02*holdY,0.3));
    } else { taxable = gain; rate = holdY>=3 ? Math.min(0.02*holdY,0.3) : 0; }
    const ded = Math.min(taxable*rate, regime==="new"?LTCG_CAP_NEW:1e12);
    return incomeTax(Math.max(taxable-ded-CGT_BASIC,0))*1.1;
  }
  // 증여세 (신고세액공제 3% 반영), 배우자 공제 6억
  const GIFT_BRACKETS = [[10000,.1,0],[50000,.2,1000],[100000,.3,6000],[300000,.4,16000],[1e12,.5,46000]];
  const SPOUSE_GIFT_DED = 60000;
  function giftTaxCalc(x){ if(x<=0) return 0; for(const [l,r,d] of GIFT_BRACKETS) if(x<=l) return (x*r-d)*0.97; }
  // 퇴직소득세 (근속연수공제·환산급여공제)
  function retTax(amtReal, n){
    n=Math.max(1,Math.round(n));
    const ded = n<=5?100*n : n<=10?500+200*(n-5) : n<=20?1500+250*(n-10) : 4000+300*(n-20);
    const conv=Math.max(0,amtReal-ded)*12/n;
    const c = conv<=800?conv : conv<=7000?800+(conv-800)*0.6 : conv<=10000?4520+(conv-7000)*0.55 : conv<=30000?6170+(conv-10000)*0.45 : 15170+(conv-30000)*0.35;
    return incomeTax(Math.max(0,conv-c))*n/12*1.1;
  }

  // 주택연금 종신지급 정액형 월지급금 (2026.3.1, 만원, 시세 억 기준) · 가입 기준 공시가 12억
  const HP_PRICE=[0,1,3,5,7,9,12];
  const HP_TBL={55:[0,15.6,46.8,78.0,109.2,140.4,187.2],60:[0,21.0,63.2,105.3,147.5,189.6,252.8],65:[0,25.3,75.8,126.4,177.0,227.6,303.5],70:[0,30.7,92.3,153.9,215.5,277.0,341.4],75:[0,38.1,114.3,190.6,266.9,343.1,366.6],80:[0,48.3,144.9,241.6,338.2,406.0,406.0]};
  const HP_LIMIT = 120000;
  function hpMonthly(age, priceEok){
    const lerp=(xs,ys,x)=>{ if(x<=xs[0]) return ys[0]; for(let i=1;i<xs.length;i++) if(x<=xs[i]) return ys[i-1]+(ys[i]-ys[i-1])*(x-xs[i-1])/(xs[i]-xs[i-1]); return ys[ys.length-1]; };
    const pr=Math.min(priceEok,12), ages=[55,60,65,70,75,80], a=Math.max(55,Math.min(80,age));
    return lerp(ages, ages.map(g=>lerp(HP_PRICE,HP_TBL[g],pr)), a);
  }

  const RULES = { pct, loanCap, propScore, PROP_GRADES, HI, DEP, FIN_INC_LINE, hiMonthly, propTaxReal, compRateTax, compTaxReal, COMP_DED_SOLO, COMP_DED_JOINT,
    incomeTax, ownerTax, HIGH_PRICE, giftTaxCalc, SPOUSE_GIFT_DED, retTax, hpMonthly, HP_LIMIT };
  root.RetireRules = RULES;
  if(typeof module!=='undefined') module.exports = RULES;
})(typeof window!=='undefined' ? window : globalThis);
