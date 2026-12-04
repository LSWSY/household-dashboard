/* 은퇴 로드맵 — 입력 스키마 (변수 정의·시나리오 버튼)
   기본값은 모두 '예시값'입니다. 우리 집 실제 값은 구글 드라이브 개인 설정(retire_scenarios)에만 둡니다.
   지명·고유명사는 일반 명칭으로 쓰고, 실제 이름은 개인 설정의 labels 로 화면에서만 바꿔 보여 줍니다. */
(function(root){
'use strict';
const E = 10000; // 억 → 만원
const yearOpts = (a,b) => Array.from({length:b-a+1},(_,i)=>[a+i,(a+i)+"년"]);
const CONTROLS = [
 {g:"① 목표", items:[
  {id:"goalMonthly",l:"월 생활비 — 은퇴 초기 (세후, 현재가치)",u:"만원",min:400,max:1500,step:10,v:700},
  {id:"lateAge",l:"생활비 조정 시작 나이",u:"세",min:65,max:95,step:1,v:80},
  {id:"lateMonthly",l:"조정 후 월 생활비 (세후, 현재가치)",u:"만원",min:300,max:1500,step:10,v:500},
  {id:"buffer",l:"예비비 (보유세·건보료는 따로 계산 — 그 밖의 여유, 따로 계산을 끄면 10% 권장)",u:"%",min:0,max:25,step:1,v:3},
  {id:"goalAge",l:"목표 점검 나이",u:"세",min:60,max:100,step:1,v:100},
  {id:"legacyGoal",l:"목표 나이에 남길 금융자산 (실질)",u:"억",min:0,max:30,step:0.5,v:3,scale:E},
  {id:"endAge",l:"계획 종료 나이 (이때까지 바닥나지 않아야 함)",u:"세",type:"select",opts:[[90,"90세"],[95,"95세"],[100,"100세"]],v:100},
 ]},
 {g:"② 은퇴 · 국민연금", items:[
  {id:"retireMe",l:"본인 은퇴 나이",u:"세",min:50,max:65,step:1,v:60},
  {id:"retireWife",l:"아내 은퇴 나이",u:"세",min:50,max:65,step:1,v:58},
  {id:"penMe",l:"본인 국민연금 (세후, 현재가치)",u:"만원/월",min:0,max:300,step:1,v:150},
  {id:"penWife",l:"아내 국민연금 (세후, 현재가치)",u:"만원/월",min:0,max:300,step:1,v:120},
  {id:"penAge",l:"국민연금 개시 나이 (10월 개시)",u:"세",min:60,max:70,step:1,v:65},
 ]},
 {g:"③ 수익률 · 물가", items:[
  {id:"infl",l:"물가상승률",u:"%",min:0,max:4,step:0.1,v:2.0},
  {id:"rAcc",l:"적립기 실질수익률 (입주 후 ~ 은퇴)",u:"%",min:0,max:9,step:0.1,v:3.0},
  {id:"rRet",l:"은퇴 후 실질수익률",u:"%",min:0,max:6,step:0.1,v:3.0},
  {id:"divYield",l:"은퇴 후 배당·이자 수익률 (명목, 위 수익률에 포함된 몫)",u:"%",min:0,max:7,step:0.1,v:3.0},
  {id:"taxDrag",l:"은퇴 후 일반계좌 배당·이자에 15.4% 과세",type:"check",v:true},
  {id:"propTaxOn",l:"보유세(재산세·종부세)를 따로 계산 (입주 다음 해부터 — 은퇴 전엔 저축에서, 은퇴 후엔 생활비에 더함)",type:"check",v:true},
  {id:"propTaxWork",l:"은퇴 전 보유세도 저축에서 뺌 (입주 후 저축 목표에 보유세가 안 들어 있을 때)",type:"check",v:true},
  {id:"hiOn",l:"건강보험료를 따로 계산 (아내 은퇴 후 피부양자 판정 · 부부 은퇴 후 지역가입자)",type:"check",v:true},
  {id:"pubRatio",l:"공시가격 / 시세 비율",u:"%",min:50,max:90,step:1,v:69},
  {id:"hiFmv",l:"건보 재산 과표 비율 (공시가격 대비 · 1주택 특례 45% 적용 여부 불확실해 보수적으로 60%)",u:"%",min:40,max:60,step:1,v:60},
  {id:"hiRate",l:"은퇴 후 건강보험료율 (2026년 7.19%, 법정 상한 8%)",u:"%",min:7,max:10,step:0.01,v:8.0},
  {id:"shelterPct",l:"금융자산 중 연금계좌·ISA 비중 (여기서 나온 배당·이자는 건보 소득에서 빠짐)",u:"%",min:0,max:100,step:5,v:30},
  {id:"privPenHI",l:"사적연금(IRP 연금 수령액)도 건보 소득에 50% 반영 (개편 논의 대비)",type:"check",v:false},
  {id:"cashReal",l:"재개발 기간 현금 실질수익률 (예금·단기채)",u:"%",min:-1,max:3,step:0.1,v:0.5},
  {id:"rMove",l:"학군 이사(B안) 매수 자금 실질수익률 (입주 다음 해~이사 연도, 예금·단기채 위주)",u:"%",min:-1,max:6,step:0.1,v:1.0,legacy:"rAcc"},
 ]},
 {g:"④ 저축 · 자녀 증여", items:[
  {id:"save2728",l:"1구간 연 저축 (2027년 ~ 1구간 마지막 해)",u:"만원/년",min:0,max:5000,step:10,v:1000},
  {id:"save2932",l:"2구간 연 저축 (1구간 다음 해 ~ 입주 전년, 분담금용)",u:"만원/년",min:0,max:10000,step:100,v:4000},
  {id:"saveAfter",l:"입주 후 연 저축 (대출 상환 후)",u:"만원/년",min:0,max:12000,step:100,v:4500},
  {id:"saveGrowth",l:"입주 후 저축 증액률 (명목)",u:"%/년",min:0,max:5,step:0.1,v:0},
  {id:"saveBoostOn",l:"학군지 이사(B안) 부족분을 이사 전까지 저축 증액으로 메우기 (입주 연도~이사 전년, 이사 후엔 원래 저축)",type:"check",v:false},
  {id:"saveAfterWife",l:"아내 은퇴 후 ~ 본인 은퇴 전 연 저축",u:"만원/년",min:0,max:6000,step:100,v:0},
  {id:"liquid0",l:"현재 가용 금융자산",u:"억",min:0,max:2,step:0.01,v:0.3,scale:E},
  {id:"stock",l:"우리사주 (매도 연도는 ⑪)",u:"억",min:0,max:1,step:0.01,v:0.1,scale:E},
  {id:"kids",l:"자녀 수 (출생 연도는 ⑪)",u:"명",min:0,max:2,step:1,v:2},
  {id:"birthMonth",l:"출산 월 (두 자녀 공통)",u:"월",min:1,max:12,step:1,v:6},
  {id:"wifeLeave",l:"아내 육아휴직 (자녀당, 출산휴가 90일 이후)",u:"개월",min:0,max:18,step:1,v:12},
  {id:"husLeave",l:"본인 육아휴직 (자녀당, 6+6 부모육아휴직)",u:"개월",min:0,max:12,step:1,v:0},
  {id:"babyCost",l:"0~1세 추가 양육비 (저축 계획에 없던 지출)",u:"만원/월",min:0,max:200,step:10,v:0},
  {id:"benefitRegime",l:"출산·양육 지원 제도",u:"",type:"select",opts:[["current","현행 (부모급여·첫만남이용권)"],["reform","개편안 (2027.7 이후 출생: 아이맞이지원금·아동기본수당)"]],v:"current"},
  {id:"giftRounds",l:"자녀당 증여 회차 (10년 단위: 2천·2천·5천·5천만원)",u:"회",min:0,max:4,step:1,v:2},
  {id:"giftMethod",l:"증여 방식",u:"",type:"select",opts:[["monthly","월 분할 (정기금 신고)"],["lump","회차 시작 때 일시"]],v:"monthly"},
  {id:"giftFunding",l:"증여 재원",u:"",type:"select",opts:[["separate","별도 재원 (부모급여·아동수당 등)"],["saving","저축에서 차감"]],v:"separate"},
 ]},
 {g:"⑤ 퇴직연금", items:[
  {id:"meSev",l:"본인 현재 예상 퇴직금 (입사 시점은 ⑪)",u:"만원",min:0,max:10000,step:10,v:2000},
  {id:"jump",l:"본인 연봉 점프 폭",u:"%",min:0,max:60,step:1,v:15},
  {id:"jumpYear",l:"연봉 점프 연도",u:"년",min:2027,max:2040,step:1,v:2032},
  {id:"gPre",l:"본인 실질 임금상승 (점프 전)",u:"%",min:0,max:4,step:0.1,v:1.0},
  {id:"gPost",l:"본인 실질 임금상승 (점프 후)",u:"%",min:0,max:4,step:0.1,v:0.5},
  {id:"dcYear",l:"DC 100% 전환 연도",u:"",type:"select",opts:[[0,"DB 유지"]].concat(yearOpts(2027,2040)),v:2032},
  {id:"rDC",l:"DC·IRP 실질수익률",u:"%",min:0,max:7,step:0.1,v:4.0},
  {id:"retMethod",l:"퇴직금 수령 방식",u:"",type:"select",opts:[["pension","연금 수령 (IRP에서 나눠 받기)"],["lump","일시금 수령 (은퇴 때 한 번에)"]],v:"pension"},
  {id:"payYears",l:"퇴직연금 수령 기간 (본인 은퇴 시점부터)",u:"년",min:10,max:40,step:1,v:20},
  {id:"wifeSalary",l:"아내 연봉 (DB)",u:"만원",min:2000,max:15000,step:100,v:5000},
  {id:"gWife",l:"아내 실질 임금상승",u:"%",min:0,max:4,step:0.1,v:1.0},
 ]},
 {g:"⑥ 재개발 입주권", items:[
  {id:"allot",l:"조합원 분양가",u:"억",min:8,max:15,step:0.1,v:10,scale:E},
  {id:"appraisal",l:"종전자산 감정가",u:"억",min:3,max:7,step:0.01,v:4,scale:E},
  {id:"ratioFinal",l:"청산 시 비례율",u:"%",min:90,max:130,step:1,v:110},
  {id:"refundYear",l:"청산 환급(추가분담) 연도",u:"년",min:2033,max:2040,step:1,v:2036},
  {id:"startYear",l:"착공 연도 (기존 건물 멸실은 그 전)",u:"년",min:2027,max:2031,step:1,v:2029},
  {id:"contractYear",l:"조합원 계약(계약금) 연도",u:"년",min:2028,max:2031,step:1,v:2029},
  {id:"midInterest",l:"중도금 후불 이자 (입주 시 정산)",u:"억",min:0,max:1,step:0.05,v:0.3,scale:E},
  {id:"newValue",l:"입주 때 신축 시세 (보수적)",u:"억",min:12,max:35,step:0.5,v:20,scale:E},
  {id:"houseGrowth",l:"주택 가격 상승률 (명목)",u:"%/년",min:-2,max:7,step:0.1,v:3.0},
 ]},
 {g:"⑦ 기존 집 · 대출", items:[
  {id:"oldSaleYear",l:"기존 집 매도 연도",u:"",type:"select",opts:[[2028,"2028년"],[2030,"2030년"],[2032,"2032년"],[2033,"2033년 (입주 때)"]],v:2028},
  {id:"oldPrice",l:"기존 집 매도가",u:"억",min:6,max:12,step:0.1,v:7,scale:E},
  {id:"rentDeposit",l:"기존 집 매도 때 이사하며 월세 보증금에 보탤 돈 (입주 때 돌려받음)",u:"억",min:0,max:4,step:0.1,v:0.5,scale:E},
  {id:"rentConv",l:"보증금을 늘린 만큼 줄어드는 월세 (전월세 전환율, 0 = 월세 그대로)",u:"%",min:0,max:7,step:0.1,v:4},
  {id:"unsecRate",l:"무담보 부채 금리 — 이자 차감 시작 연도(⑪)부터 미상환 시 차감",u:"%",min:0,max:9,step:0.1,v:5.0},
  {id:"mortRate",l:"잔금대출 금리",u:"%",min:2,max:8,step:0.1,v:4.5},
  {id:"capOverride",l:"잔금대출 한도 직접 지정 (0 = 현행 규제 자동)",u:"억",min:0,max:8,step:0.1,v:0,scale:E},
  {id:"mortYears",l:"잔금대출 만기",u:"",type:"select",opts:[[20,"20년"],[24,"24년"],[30,"30년"],[40,"40년"]],v:30},
 ]},
 {g:"⑧ 학군지 이사 · 갈아타기", items:[
  {id:"moveMode",l:"이사 방식",u:"",type:"select",opts:[["none","이사 안 함 (재개발 집 거주)"],["A","A안: 재개발 집 전세 주고 학군지 전세"],["B","B/C안: 재개발 집 매도 후 매수"]],v:"none"},
  {id:"move2Year",l:"이사 연도",u:"년",min:2035,max:2050,step:1,v:2040},
  {id:"newPremium",l:"매수할 집 가격 (재개발 집 매도가 대비 ±)",u:"억",min:-10,max:15,step:0.5,v:5,scale:E},
  {id:"newLoan",l:"신규 대출 총액 (주담대 한도 초과분은 신용대출)",u:"억",min:0,max:8,step:0.1,v:4,scale:E},
  {id:"mvCap",l:"갈아타기 주담대 한도 (0 = 현행 규제 자동)",u:"억",min:0,max:15,step:0.5,v:0,scale:E},
  {id:"creditRate",l:"신용대출 금리",u:"%",min:3,max:9,step:0.1,v:5.5},
  {id:"creditMethod",l:"신용대출 상환 방식",u:"",type:"select",opts:[["amort","원리금 균등 (기간 안에 다 갚음)"],["bullet","만기 일시 (이자만 내고 연장, 원금은 집 줄일 때·은퇴 때 상환)"]],v:"amort"},
  {id:"creditYears",l:"신용대출 상환 기간 (원리금 균등일 때)",u:"년",min:3,max:20,step:1,v:10},
 ]},
 {g:"⑨ 공동명의 · 양도세", items:[
  {id:"jointOn",l:"아내에게 지분 증여 (공동명의)",type:"check",v:false},
  {id:"shareAuto",l:"지분 자동 계산 (배우자 공제 6억과 아내 자금 중 작은 쪽에 맞춤)",type:"check",v:false},
  {id:"giftBuffer",l:"6억 한도에서 남길 여유 (평가 오차 대비, 자동 계산 때)",u:"억",min:0,max:2,step:0.1,v:0.5,scale:E},
  {id:"share",l:"증여 지분 (자동 계산을 켜면 자동으로 바뀜)",u:"%",min:5,max:90,step:1,v:25},
  {id:"giftYear",l:"증여 연도 (입주 연도 전 = 입주권 단계, 조합원 분양 계약 이후 권장)",u:"년",min:2028,max:2040,step:1,v:2030},
  {id:"carryOver",l:"이월과세 보수적 가정 (증여 후 10년 안 매도 시 12억 초과 과세분에 이월과세 적용)",type:"check",v:false},
  {id:"ticketNow",l:"입주권 현재 시세 (2026년, 권리가액+프리미엄 · 이주비 차감 전)",u:"억",min:0,max:25,step:0.1,v:9,scale:E},
  {id:"ticketOverride",l:"증여 연도 입주권 시가 직접 입력 (0 = 자동 추정, 감정·매매사례로 확인)",u:"억",min:0,max:25,step:0.1,v:0,scale:E},
  {id:"oldWifeDebt",l:"무담보 부채 중 아내 명의 (나머지는 남편 명의)",u:"억",min:0,max:3.1,step:0.01,v:0.5,scale:E},
  {id:"husDebtMode",l:"남편 명의 부채를 기존 집 대금으로 갚는 방식 (아내 자금 계산)",u:"",type:"select",opts:[["loan","아내가 남편에게 빌려줌 (차용증 · 남편이 매년 상환)"],["gift","아내가 남편에게 증여 (남편 쪽 배우자 공제 6억 안)"],["self","남편이 자기 돈으로 따로 갚음 (그만한 남편 자금이 있을 때만)"]],v:"loan"},
  {id:"husRepay",l:"남편이 아내에게 갚는 금액 (빌려준 경우, 이자 차감 시작 연도부터)",u:"만원/년",min:0,max:5000,step:100,v:1000},
  {id:"wifeSaveShare",l:"가계 저축 중 아내 몫 (아내 분담금 자금 계산용)",u:"%",min:0,max:100,step:5,v:45},
  {id:"sellYear",l:"재개발 집 매도 검토 연도 (B안 이사·다운사이징이 있으면 그 해를 사용)",u:"년",min:2034,max:2065,step:1,v:2043},
  {id:"taxRegime",l:"장기보유특별공제 기준",u:"",type:"select",opts:[["new","2026 개편안 (거주 연 8%)"],["cur","현행 (보유 4% + 거주 4%)"]],v:"new"},
 ]},
 {g:"⑩ 은퇴 후 집 활용", items:[
  {id:"hsMode",l:"집 활용 방식",u:"",type:"select",opts:[["keep","계속 거주 (유지)"],["down","매도 후 작은 집 매수 (다운사이징)"],["swap","반전세 주고 작은 집 전세 (스왑)"]],v:"keep"},
  {id:"hsYear",l:"실행 연도",u:"년",min:2045,max:2075,step:1,v:2052},
  {id:"smallRatio",l:"옮겨 갈 집 가격 (실행 연도 우리 집 시세의 %)",u:"%",min:20,max:100,step:1,v:50},
  {id:"smallGap",l:"옮겨 갈 집 가격 상승률 (지금 집 대비 차이)",u:"%p",min:-3,max:2,step:0.1,v:0},
  {id:"hpOn",l:"살고 있는 집으로 주택연금 가입",type:"check",v:false},
  {id:"hpAge",l:"주택연금 가입 나이 (부부 중 연소자)",u:"세",min:55,max:85,step:1,v:70},
  {id:"jeonseRatio",l:"전세가율 (시세 대비)",u:"%",min:35,max:80,step:1,v:55},
  {id:"depositPct",l:"반전세 보증금 (전세금 대비)",u:"%",min:10,max:90,step:5,v:40},
  {id:"convRate",l:"전월세 전환율",u:"%",min:3,max:7,step:0.1,v:4.5},
  {id:"rentTax",l:"월세 소득세·건보료 부담 (실효)",u:"%",min:0,max:40,step:1,v:20},
 ]},
 {g:"⑪ 고정 사실 (개인 설정 · 모든 시나리오 공통)", items:[
  {id:"birthYear",l:"부부 출생 연도 (동갑 기준)",u:"년",min:1960,max:2005,step:1,v:1995},
  {id:"hireMe",l:"본인 입사 시점 (연도 + (월−1)/12)",u:"년",min:2000,max:2030,step:1/12,v:2022},
  {id:"hireWife",l:"아내 입사 시점 (연도 + (월−1)/12)",u:"년",min:2000,max:2030,step:1/12,v:2022},
  {id:"birth1Year",l:"첫째 출생 연도",u:"년",min:2026,max:2040,step:1,v:2028},
  {id:"birth2Year",l:"둘째 출생 연도",u:"년",min:2026,max:2045,step:1,v:2030},
  {id:"save1End",l:"1구간 저축 마지막 해",u:"년",min:2026,max:2035,step:1,v:2028},
  {id:"moveInYear",l:"재개발 입주 연도",u:"년",min:2028,max:2040,step:1,v:2033},
  {id:"midPayYear",l:"중도금 자납 연도",u:"년",min:2027,max:2040,step:1,v:2032},
  {id:"stockYear",l:"우리사주 매도 연도",u:"년",min:2026,max:2040,step:1,v:2030},
  {id:"holdFrom",l:"재개발 집 보유 시작 연도 (양도세 보유기간)",u:"년",min:2000,max:2035,step:1,v:2026},
  {id:"unsecDebt",l:"무담보 부채 총액 (기존 집 대금으로 상환)",u:"억",min:0,max:6,step:0.01,v:3,scale:E},
  {id:"unsecFrom",l:"무담보 부채 이자 차감 시작 연도",u:"년",min:2026,max:2040,step:1,v:2029},
  {id:"oldJeonse",l:"기존 집 전세금 (매도 때 반환)",u:"억",min:0,max:10,step:0.01,v:3.5,scale:E},
  {id:"oldSaleCost",l:"기존 집 매도 비용",u:"만원",min:0,max:3000,step:10,v:500},
  {id:"relocLoan",l:"이주비 대출 (입주 때 상환)",u:"억",min:0,max:5,step:0.01,v:1.5,scale:E},
  {id:"oldHomeCost",l:"종전주택 취득가 + 취득 비용 (양도세 계산)",u:"억",min:0,max:15,step:0.01,v:7,scale:E},
  {id:"moveInAcq",l:"입주 취득세·등기 (추정)",u:"만원",min:0,max:10000,step:10,v:2000},
 ]},
];
const DEFAULTS = {}; CONTROLS.forEach(g=>g.items.forEach(c=>DEFAULTS[c.id]= c.scale? c.v*c.scale : c.v));
// 예전 설정 파일의 키 이름 → 지금 키 이름
const ALIASES = { pcSaleYear:"oldSaleYear", pcPrice:"oldPrice", pcWifeDebt:"oldWifeDebt" };
// 저장된 설정을 읽을 때: 옛 키 이름을 바꾸고, 없는 키는 base(개인 기본값, 없으면 예시값)로 채운다
function normalize(obj, base){
  const out = Object.assign({}, base||DEFAULTS);
  for(const k in (obj||{})) out[ALIASES[k]||k] = obj[k];
  return out;
}
// 기준 계획(고정한 계획)을 읽을 때: 고정 뒤에 추가된 변수는 스키마 기본값 대신 '추가되기 전과 같은 계산'이 되는 값으로 채운다.
// 변수 정의의 legacy 가 그 값 — 문자열이면 같은 계획의 다른 변수 값(예: rMove → rAcc), 아니면 그 값 자체.
// 새 변수를 추가할 때는 legacy 를 꼭 적는다.
function normalizeFrozen(obj, base){
  const out = normalize(obj, base);
  CONTROLS.forEach(g=>g.items.forEach(c=>{ if(c.legacy!==undefined && !(c.id in (obj||{}))) out[c.id] = typeof c.legacy==="string" ? out[c.legacy] : c.legacy; }));
  return out;
}
// 시나리오 버튼: p 는 화면 단위(억)로 적고 누를 때 내부 단위로 바꾼다
const PRESETS = [
 {n:"기본안 (모두 해제)", p:{}, grp:""},
 {n:"기존 집 입주 때 매도", p:{oldSaleYear:2033}, grp:"기존 집"},
 {n:"학군 A (전세 스왑)", p:{moveMode:"A",move2Year:2040}, grp:"학군지 이사"},
 {n:"학군 B (같은 가격대)", p:{moveMode:"B",move2Year:2040,newPremium:0,newLoan:4}, grp:"학군지 이사"},
 {n:"학군 C (+5억 상급지)", p:{moveMode:"B",move2Year:2040,newPremium:5,newLoan:4}, grp:"학군지 이사"},
 {n:"공동명의 (입주권 단계 아내 25%)", p:{jointOn:true,shareAuto:false,share:25,giftYear:2030}, grp:"명의"},
 {n:"공동명의 (입주권 단계 · 6억 한도 맞춤)", p:{jointOn:true,shareAuto:true,giftYear:2030}, grp:"명의"},
 {n:"은퇴 시 다운사이징",  p:{hsMode:"down",hpOn:false}, grp:"은퇴 후 집"},
 {n:"다운사이징 + 주택연금", p:{hsMode:"down",hpOn:true}, grp:"은퇴 후 집"},
 {n:"저축 연 2% 증액", p:{saveGrowth:2}, grp:"저축·증여"},
 {n:"증여 4회차 · 저축 차감", p:{giftRounds:4,giftFunding:"saving"}, grp:"저축·증여"},
];
const SCHEMA = { E, CONTROLS, DEFAULTS, ALIASES, normalize, normalizeFrozen, PRESETS };
root.RetireSchema = SCHEMA;
if(typeof module!=='undefined') module.exports = SCHEMA;
})(typeof window!=='undefined' ? window : globalThis);
