/* 은퇴 로드맵 — 화면 (가계부 '은퇴 로드맵' 탭)
   원본 시뮬레이터 화면을 옮긴 것. 계산은 RetireEngine, 변수 정의는 RetireSchema.
   설정은 가계부와 같은 구글 드라이브 저장소(sget/sset)의 'retire_scenarios' 파일에 둔다:
   { active, base(개인 기본값), labels(일반 명칭 → 실제 이름), events(타임라인 추가 일정), items{이름: 설정} } */
(function(root){
'use strict';
const STORE_KEY = 'retire_scenarios';
const HTML = "<header>\n  <div>\n    <h1>은퇴 로드맵</h1>\n    <div class=\"sub\">2026년 12월 제도 기준 · 차트 단위 억 원 · 별도 표기 없으면 현재 물가 기준(실질) · 설정은 구글 드라이브에 저장됩니다<span id=\"rNote\"></span></div>\n  </div>\n  <div class=\"toolbar\">\n    <div class=\"switches\">\n      <span class=\"swwrap\"><label class=\"sw\"><input type=\"checkbox\" id=\"swReal\" checked><span class=\"track\"></span><span>현재 물가 기준</span></label><span class=\"help\" tabindex=\"0\" aria-label=\"설명\">?<span class=\"bubble\" role=\"tooltip\">켜면 모든 금액을 지금(2026년) 돈 가치로 환산해 보여줍니다. 끄면 그 해에 실제로 찍히는 금액(명목)으로 보여줘서, 물가 상승만큼 숫자가 커집니다.</span></span></span>\n      <span class=\"swwrap\"><label class=\"sw\"><input type=\"checkbox\" id=\"swPin\"><span class=\"track\"></span><span>현재 결과 비교선</span></label><span class=\"help\" tabindex=\"0\" aria-label=\"설명\">?<span class=\"bubble\" role=\"tooltip\">켜는 순간의 결과(총자산)를 점선으로 고정합니다. 이후 시나리오나 변수를 바꾸면 새 결과와 점선을 겹쳐 비교할 수 있습니다. 끄면 점선이 사라집니다.</span></span></span>\n      <span class=\"swwrap\"><label class=\"sw\"><input type=\"checkbox\" id=\"swTable\"><span class=\"track\"></span><span>연도별 표</span></label><span class=\"help\" tabindex=\"0\" aria-label=\"설명\">?<span class=\"bubble\" role=\"tooltip\">켜면 자산 흐름 탭으로 이동해, 차트 아래에 주요 연도별 금융자산·퇴직연금·주택·대출 표를 보여줍니다.</span></span></span>\n    </div>\n    <select id=\"rScen\" title=\"저장한 시나리오\"></select>\n    <button id=\"btnSaveAs\">이름으로 저장</button>\n    <button id=\"btnBaseline\" title=\"지금 입력값 전체를 복사해 이름·날짜를 붙여 보관합니다. 이후 시나리오를 고쳐도 바뀌지 않습니다.\">기준 계획으로 고정</button>\n    <button id=\"btnDelScen\">삭제</button>\n    <button id=\"btnExport\">파일로 내보내기</button>\n    <label class=\"btn\">파일 불러오기<input id=\"fileImport\" type=\"file\" accept=\".json\" hidden></label>\n    <button id=\"btnReset\">초기화</button>\n  </div>\n</header>\n<div class=\"presets\" id=\"presets\"><span>시나리오</span></div>\n<nav class=\"rtabs\" id=\"rtabs\">\n  <button data-tab=\"sum\" class=\"act\">한눈에 보기</button>\n  <button data-tab=\"check\">계획 점검</button>\n  <button data-tab=\"flow\">자산 흐름</button>\n  <button data-tab=\"redev\">재개발·대출</button>\n  <button data-tab=\"inc\">은퇴 생활비</button>\n  <button data-tab=\"tax\">세금·주거</button>\n  <button data-tab=\"all\">모든 변수</button>\n  <button data-tab=\"link\">실적 연결</button>\n</nav>\n\n<!-- 한눈에 보기 -->\n<div class=\"tabpane act\" id=\"rt-sum\">\n  <div class=\"hero\"><div class=\"big\" id=\"headline\"></div><div class=\"sub\" id=\"headSub\"></div></div>\n  <div class=\"alertbar\" id=\"alertSum\"></div>\n  <div class=\"kpis k4\" id=\"kpis\"></div>\n  <div class=\"sumgrid\">\n    <div class=\"stack\">\n    <section class=\"card\">\n      <h2>자산 구성 추이</h2>\n      <div class=\"cap\" id=\"capSum\"></div>\n      <div class=\"legend\" id=\"lgSum\"></div>\n      <svg id=\"chSum\" viewBox=\"0 0 900 330\"></svg>\n    </section>\n    <section class=\"card\">\n      <h2>시기별 저축액</h2>\n      <div class=\"cap\" id=\"capSave\"></div>\n      <div class=\"legend\" id=\"lgSave\"></div>\n      <svg id=\"chSave\" viewBox=\"0 0 900 220\"></svg>\n      <div id=\"saveTbl\"></div>\n      <h2 style=\"margin-top:16px\">저축 외 큰 현금 흐름</h2>\n      <div class=\"cap\">한 번에 들어오거나 나가는 돈입니다. 이자·투자 수익은 따로 붙습니다.</div>\n      <div id=\"cevTbl\"></div>\n    </section>\n    </div>\n    <div class=\"stack\">\n      <section class=\"card\"><h2>점검 결과</h2><ul class=\"checks\" id=\"checks\"></ul></section>\n      <section class=\"card\"><h2>핵심 변수</h2><div class=\"cap\">자주 바꿔볼 값만 모았습니다. 나머지는 각 상세 탭에 있습니다.</div><div id=\"quick\"></div></section>\n    </div>\n  </div>\n</div>\n\n<!-- 자산 흐름 -->\n<div class=\"tabpane\" id=\"rt-flow\"><div class=\"detail\"><div class=\"stack\">\n  <section class=\"card\">\n    <h2>생애 타임라인</h2>\n    <div class=\"cap\">재생을 누르면 연도 커서가 움직이며 차트와 스냅샷이 함께 바뀝니다. 차트 위에 마우스를 올려도 커서가 이동합니다.</div>\n    <svg id=\"tl\" viewBox=\"0 0 900 150\"></svg>\n    <div class=\"scrub\"><button id=\"btnPlay\" class=\"primary\">▶ 재생</button><input id=\"rYear\" type=\"range\" min=\"2026\" max=\"2097\" step=\"1\" value=\"2057\"><b id=\"yearLbl\" style=\"min-width:120px;font-variant-numeric:tabular-nums\"></b></div>\n    <div class=\"snap\" id=\"snap\"></div>\n  </section>\n  <section class=\"card\">\n    <h2>자산 구성 추이 (상세)</h2>\n    <div class=\"cap\" id=\"capNW\"></div>\n    <div class=\"legend\" id=\"lgNW\"></div>\n    <svg id=\"chNW\" viewBox=\"0 0 900 320\"></svg>\n    <div id=\"tblNW\"></div>\n  </section>\n  <section class=\"card\">\n    <h2>적립기 수익률에 따른 계획 종료 시 잔액</h2>\n    <div class=\"cap\" id=\"capSens\"></div>\n    <svg id=\"chSens\" viewBox=\"0 0 900 260\"></svg>\n  </section>\n</div><aside class=\"side\" data-groups=\"0,1,2,3,4\"></aside></div></div>\n\n<!-- 재개발·대출 -->\n<div class=\"tabpane\" id=\"rt-redev\"><div class=\"detail\"><div class=\"stack\">\n  <section class=\"card\">\n    <h2>재개발 기간 현금 흐름 (명목)</h2>\n    <div class=\"cap\" id=\"capCash\"></div>\n    <svg id=\"chCash\" viewBox=\"0 0 900 300\"></svg>\n    <div class=\"warn\" id=\"warnCash\"></div>\n  </section>\n  <section class=\"card\">\n    <h2>출산·육아휴직이 저축에 주는 영향</h2>\n    <div class=\"cap\" id=\"capBaby\"></div>\n    <div id=\"babyTbl\"></div>\n  </section>\n  <section class=\"card\">\n    <h2>입주 정산표 (명목)</h2>\n    <div class=\"cap\">입주 때 한꺼번에 갚거나 내야 하는 돈과, 그 돈을 어디서 마련하는지입니다.</div>\n    <div id=\"settle\"></div>\n  </section>\n</div><aside class=\"side\" data-groups=\"5,6,3\"></aside></div></div>\n\n<!-- 은퇴 생활비 -->\n<div class=\"tabpane\" id=\"rt-inc\"><div class=\"detail\"><div class=\"stack\">\n  <section class=\"card\">\n    <h2>은퇴 후 생활비 재원</h2>\n    <div class=\"cap\" id=\"capInc\"></div>\n    <div class=\"legend\" id=\"lgInc\"></div>\n    <svg id=\"chInc\" viewBox=\"0 0 900 320\"></svg>\n  </section>\n  <section class=\"card\">\n    <h2>세금·건강보험료 예측</h2>\n    <div class=\"cap\" id=\"capTx\"></div>\n    <div id=\"txTbl\"></div>\n    <ul class=\"checks\" id=\"txNotes\" style=\"margin-top:12px\"></ul>\n  </section>\n  <section class=\"card\">\n    <h2>은퇴 후 집 활용 방법 비교</h2>\n    <div class=\"cap\" id=\"capHS\"></div>\n    <div id=\"hsTbl\"></div>\n    <ul class=\"checks\" id=\"hsNotes\" style=\"margin-top:12px\"></ul>\n  </section>\n</div><aside class=\"side\" data-groups=\"9,0,2\"></aside></div></div>\n\n<!-- 세금·주거 -->\n<div class=\"tabpane\" id=\"rt-tax\"><div class=\"detail\"><div class=\"stack\">\n  <div class=\"alertbar\" id=\"alertTax\"></div>\n  <section class=\"card\">\n    <h2>재개발 집 매도 시 양도세 (거주기간별)</h2>\n    <div class=\"cap\" id=\"capTax\"></div>\n    <div class=\"legend\" id=\"lgTax\"></div>\n    <svg id=\"chTax\" viewBox=\"0 0 900 260\"></svg>\n  </section>\n  <section class=\"card\">\n    <h2>재개발 집 매도 시점 점검</h2>\n    <div class=\"cap\" id=\"capSell\"></div>\n    <div id=\"sellBox\"></div>\n  </section>\n  <section class=\"card\"><h2>학군지 이사 시나리오 요약</h2><div id=\"moveSum\" class=\"cap\" style=\"font-size:13.5px;color:var(--text-primary)\"></div></section>\n</div><aside class=\"side\" data-groups=\"7,8\"></aside></div></div>\n\n<!-- 모든 변수 -->\n<div class=\"tabpane\" id=\"rt-all\"><div class=\"allvars\" id=\"allvars\"></div></div>\n<div class=\"tabpane\" id=\"rt-check\"></div>\n<div class=\"tabpane\" id=\"rt-link\"></div>\n\n<div class=\"foot\">\n  계산 방식 요약: 연 단위 시뮬레이션. 저축은 대출 상환 후 금액(사용자 계획) 기준이며, 이자 차감 시작 연도 이후에도 남은 무담보 부채 이자는 금융자산에서 차감합니다.\n  재개발 분담금 = 조합원 분양가 − 감정가(비례율 100%). 입주 시 이주비·중도금 대출·잔금·후불 이자·취득세를 잔금대출과 보유 현금으로 정산합니다(대출 한도: LTV 40%, 시가 15억 이하 6억·25억 이하 4억·초과 2억).\n  퇴직금은 DB(평균임금×근속) 또는 DC 전환 후 연 1개월분 적립으로 계산하고, 은퇴 시 금융자산에 합산합니다. 은퇴 후에는 목표 생활비(+여유)에서 국민연금을 뺀 금액을 매년 인출합니다.\n  자녀 증여는 회차당 10년 공제 한도(미성년 2천만원, 성년 5천만원)를 쓰며, 월 분할은 정기금 평가(3% 할인)로 한도의 약 1.14배를 10년간 나눠 넣습니다.\n  양도세는 1세대 1주택 고가주택(12억 초과분) 기준 근사치입니다. 세법·대출 규제는 2026년 12월 기준이고 장특공 개편안은 정부안입니다. 투자 권유가 아닌 계획용 추정치입니다.\n</div>\n</div>\n<div class=\"tip\" id=\"rtip\"></div>";
let mounted = false;
async function mount(el){
  if(mounted) return; mounted = true;
  el.innerHTML = '<div class="viz-root">'+HTML+'</div>';
  let store = null;
  try{ store = await root.sget(STORE_KEY, null); }catch(e){ console.error(e); }
  init(el, store || {});
}
function init(ROOT, STORE){
const { E, pct, simulate, requiredReturn, reqSaveForMove, wifeFund, autoShare, giftInfo, cgt, liveYears, within10, babyFlows, newPriceOf } = root.RetireEngine;
const { CONTROLS, PRESETS, normalize } = root.RetireSchema;
STORE.items = STORE.items || {}; STORE.labels = STORE.labels || {}; STORE.events = STORE.events || [];
let DEFAULTS = normalize(STORE.base || {}, root.RetireSchema.DEFAULTS);
if(!STORE.active || !STORE.items[STORE.active]){ STORE.active = Object.keys(STORE.items)[0] || "기본"; }
// ⑪ 고정 사실(출생 연도·입사 시점·부채 등)은 시나리오와 상관없는 사실 — 개인 기본값(STORE.base)에서만 가져온다.
// 시나리오·기준 계획에 예전 값이 저장돼 있어도 불러올 때 덮어쓴다.
const FACT_KEYS = CONTROLS.find(g=>g.g.startsWith("⑪")).items.map(c=>c.id);
const withFacts = p => { if(STORE.base) for(const k of FACT_KEYS) p[k] = DEFAULTS[k]; return p; };
let P = withFacts(normalize(STORE.items[STORE.active], DEFAULTS));
let ACT = null; // 가계부 실적 (RetireActuals.compute 결과)
STORE.baselines = STORE.baselines || [];
let REAL = true, pinned = null, showTable = false, cursorYear = 2057, playing = null;
const YEARS = Array.from({length:72},(_,i)=>2026+i);
// 일반 명칭 → 실제 이름 (개인 설정 labels). 화면에 보이는 글자만 바꾼다
const lab = s => { for(const k in STORE.labels) s = s.split(k).join(STORE.labels[k]); return s; };
function relabel(node){ if(!Object.keys(STORE.labels).length) return; const w=document.createTreeWalker(node, NodeFilter.SHOW_TEXT); let n; while((n=w.nextNode())){ const v=lab(n.nodeValue); if(v!==n.nodeValue) n.nodeValue=v; } }
// 드라이브 저장 (입력이 멈추고 1.5초 뒤 한 번)
let saveTimer = null, lastSaved = JSON.stringify(STORE);
function persist(){ clearTimeout(saveTimer); saveTimer = setTimeout(()=>{ const s=JSON.stringify(STORE); if(s===lastSaved) return; lastSaved=s; root.sset(STORE_KEY, STORE); }, 1500); }
function saveState(){ STORE.items[STORE.active] = Object.assign({}, P); persist(); }
function capRuleText(p){ return p.mvCap>0 ? "직접 입력한 한도" : "현행 규제: 시세 15억 이하 6억 · 25억 이하 4억 · 초과 2억, LTV 40%"; }
function creditDesc(p,S){
  if(p.creditMethod==="bullet") return `${p.creditRate}%, 만기 일시 — 이자만 연 약 ${Math.round(S.credPmt).toLocaleString()}만원${S.dsExtraFirst>0?`, 그동안 저축 연 약 ${Math.round(S.dsExtraFirst).toLocaleString()}만원 감소`:", 기존 잔금대출 상환액보다 적어 저축 감소 없음"} · 원금은 ${p.hsMode==="down"&&p.hsYear>p.move2Year&&p.hsYear<p.birthYear+p.retireMe?`${p.hsYear}년 집 줄일 때`:`${p.birthYear+p.retireMe}년 은퇴 때`} 상환`;
  return `${p.creditRate}%, ${p.creditYears}년 원리금 균등 → 그동안 저축 연 약 ${Math.round(S.dsExtraFirst).toLocaleString()}만원 감소`;
}
const fmtE = v => (v/E).toFixed(Math.abs(v)>=10*E?1:2).replace(/\.00$/,"") ;
const fE = v => (v/E).toFixed(1)+"억";
const fM = v => Math.abs(v)>=E ? (v/E).toFixed(1)+"억" : Math.round(v/100)*100>=0||true ? (Math.round(v/100)*100).toLocaleString()+"만원" : "";
const svgNS = "http://www.w3.org/2000/svg";
function el(tag, attrs, parent, text){ const e=document.createElementNS(svgNS,tag); for(const k in attrs) e.setAttribute(k,attrs[k]); if(text!=null) e.textContent=lab(String(text)); if(parent) parent.appendChild(e); return e; }
function niceTicks(min,max,n){ const span=max-min||1; const step0=span/n; const mag=Math.pow(10,Math.floor(Math.log10(step0))); const err=step0/mag; const step=(err>=7.5?10:err>=3.5?5:err>=1.5?2:1)*mag; const t=[]; for(let v=Math.ceil(min/step)*step; v<=max+1e-9; v+=step) t.push(+v.toFixed(6)); return t; }
const css = n => getComputedStyle(document.querySelector(".viz-root")).getPropertyValue(n).trim();
const tip = document.getElementById("rtip");
function showTip(evt, html){ tip.innerHTML=lab(html); tip.style.display="block"; const x=evt.clientX+14, y=evt.clientY+14; const w=tip.offsetWidth, h=tip.offsetHeight; tip.style.left=Math.min(x, innerWidth-w-8)+"px"; tip.style.top=Math.min(y, innerHeight-h-8)+"px"; }
function hideTip(){ tip.style.display="none"; }

/* ---------------- 패널 ---------------- */
const CTL={}; CONTROLS.forEach(g=>g.items.forEach(c=>CTL[c.id]=c));
const HINTS={
 "①":"목표는 '목표 점검 나이에 금융자산(퇴직연금 포함, 지금 돈 가치)이 얼마 남는가'로 판단합니다. 계획 종료 나이까지 금융자산이 바닥나지 않는 것도 함께 확인합니다. 목표 점검 나이가 계획 종료 나이보다 크면 계획 종료 나이로 맞춥니다.",
 "③":"보유세·건보료를 따로 계산하면 은퇴 전에는 저축에서, 은퇴 후에는 생활비에 더해서 빠집니다. 그만큼 예비비(%)를 낮춰야 이중으로 잡히지 않아요. 배당·이자는 은퇴 후 총수익률 안에 들어 있는 현금 수익입니다. 바꿔도 총자산 결과는 같고 생활비 재원 구성만 달라집니다. 일반계좌 배당·이자가 연 1,000만원을 넘으면 건보료에 전액 반영되니 연금계좌·ISA 안에서 받는 것이 유리합니다.",
 "④":"육아휴직 급여는 2026년 기준(비과세)이며, 아내 세후 월급은 연봉의 82%로 추정했습니다. 부모급여·첫만남이용권(현행) 또는 아이맞이지원금·아동기본수당(2027년 7월 이후 출생아 대상 정부 개편안, 법 개정 전)은 0~1세 기간만 저축에 보태고, 이후 아동수당은 자녀 증여·양육비에 쓴다고 가정합니다. 증여 회차는 0~9세 2천만원, 10~19세 2천만원, 20~29세 5천만원, 30~39세 5천만원 순서입니다. 공제 한도 이내라도 반드시 증여 신고를 해야 자녀 재산으로 인정됩니다.",
 "⑤":"퇴직금은 IRP 계좌에 '퇴직소득 원금'과 '운용수익'으로 나눠 쌓입니다. 연금 수령 시 원금은 퇴직소득세의 70%(10년차까지)·60%(11년차부터), 운용수익은 연금소득세 5.5~3.3%(연 1,500만원 초과분 16.5%)로 과세하고, 10년차까지는 연간 수령한도(잔액÷(11−연차)×120%)를 적용합니다. 일시금은 원금에 퇴직소득세 전액, 운용수익에 16.5%를 매깁니다. 퇴직소득세는 2026년 세법 기준이며 공제액이 물가만큼 오른다고 가정했습니다.",
 "⑧":"A안은 자산 변화가 없지만 전세 준 기간은 개편안 장특공(거주)에 들어가지 않습니다. B안 매수가는 이사 연도 재개발 집 예상 시세에 입력한 금액을 더해 정합니다. 주담대 한도는 '갈아타기 주담대 한도'를 0으로 두면 현행 규제(2025.10.15 대책: 시세 15억 이하 6억 · 25억 이하 4억 · 초과 2억 · LTV 40%)로 자동 계산하고, 값을 넣으면 그 금액을 씁니다. 이사 시점 규제를 예상해 직접 넣어 보세요. 신규 대출 총액에서 모자라는 만큼은 신용대출로 빌립니다. 저축 연 5천만원에는 입주 때 잔금대출 상환액이 이미 들어 있다고 보므로, 갈아탄 뒤 원리금이 그보다 늘어난 만큼만 저축에서 뺍니다.",
 "⑩":"다운사이징은 매도가의 0.5%(중개), 새 집 가격의 4%(취득세·중개)를 비용으로 넣고 남는 돈을 금융자산으로 운용합니다. 반전세 스왑은 지금 집을 '보증금+월세'로 주고, 시세×비율인 작은 집을 전세로 얻는다고 봅니다. 보증금은 집값과 함께 오르고, 돌려줄 보증금은 순자산에서 뺍니다. 주택연금은 2026년 3월 한국주택금융공사 종신 정액형 표를 쓰고, 가입 기준(공시가 12억)과 산정 상한(시세 12억)이 물가만큼 오른다고 가정합니다. 월지급금은 가입 후 고정(명목)이며, 받은 돈과 이자(연 5.5%)는 집값 한도 안에서 순자산에서 뺍니다.",
 "⑨":"입주권 단계(입주 전) 증여는 입주권 시가로 평가해 준공 후보다 증여가액이 낮습니다. 자동 추정 = 입주 예상 시세를 그해로 할인한 값 − 남은 분담금(중도금 대출 포함)에서, 지금 시세(입주권 현재 시세)와의 차이가 입주까지 줄어든다고 보고 보정한 값입니다. 단순증여(이주비는 남편 채무로 유지) 기준이라 이주비는 빼지 않습니다. 입주권 단계 증여면 아내 장특공 보유기간은 준공(입주)부터, 아내 지분 분담금은 아내 돈으로 낸다고 보고 '아내 자금'을 점검합니다. 실제 평가는 감정가·매매사례로 하니 확인 후 직접 입력하세요. 분양 자격·공유 대표자·명의 변경 절차는 사업시행자와 주민대표회의, 대출 승계(부담부증여)는 세무사 확인이 필요합니다. 양도세는 재개발 집을 실제로 팔 때(B안 이사·다운사이징) 적용됩니다."
};
function ctlHTML(c){
  const val=P[c.id];
  if(c.type==="select") return `<div class="ctl wide"><label>${c.l}</label><select data-k="${c.id}">${c.opts.map(o=>`<option value="${o[0]}" ${String(o[0])===String(val)?"selected":""}>${o[1]}</option>`).join("")}</select></div>`;
  if(c.type==="check") return `<div class="ctl chk"><input type="checkbox" data-k="${c.id}" ${val?"checked":""}><label>${c.l}</label></div>`;
  const sc=c.scale||1, sh=+(val/sc).toFixed(4);
  return `<div class="ctl"><label>${c.l} <span class="unit">(${c.u})</span></label><input type="range" data-k="${c.id}" min="${c.min}" max="${c.max}" step="${c.step}" value="${sh}"><input type="number" data-k="${c.id}" min="${c.min}" max="${c.max}" step="${c.step}" value="${sh}"></div>`;
}
function groupHTML(g, open){ const key=g.g.slice(0,1); return `<details ${open?"open":""}><summary>${g.g}</summary>${g.items.map(ctlHTML).join("")}${HINTS[key]?`<div class="hint">${HINTS[key]}</div>`:""}</details>`; }
function buildPanels(){
  document.querySelectorAll(".side[data-groups]").forEach(a=>{ a.innerHTML=a.dataset.groups.split(",").map((gi,j)=>groupHTML(CONTROLS[+gi], true)).join(""); });
  document.getElementById("allvars").innerHTML=[[0,1,2],[3,4,5],[6,7,8,9,10]].map(col=>`<section class="card">${col.map(gi=>groupHTML(CONTROLS[gi],true)).join("")}</section>`).join("");
  const QUICK=["goalMonthly","lateAge","lateMonthly","goalAge","legacyGoal","rAcc","saveAfter","saveGrowth","retireMe","newValue","moveMode","giftRounds"];
  document.getElementById("quick").innerHTML=QUICK.map(k=>ctlHTML(CTL[k])).join("");
  document.querySelectorAll("[data-k]").forEach(inp=>{
    const c=CTL[inp.dataset.k];
    const ev = inp.type==="range"?"input":"change";
    inp.addEventListener(ev,e=>{
      let v;
      if(inp.type==="checkbox") v=inp.checked;
      else if(inp.tagName==="SELECT"){ v=isNaN(+inp.value)? inp.value : +inp.value; }
      else { if(inp.value===""||isNaN(+inp.value)) return; v=+inp.value*(c.scale||1); }
      P[c.id]=v; if(STORE.base && FACT_KEYS.includes(c.id)){ STORE.base[c.id]=v; DEFAULTS[c.id]=v; } // 고정 사실은 모든 시나리오 공통
      syncInputs(inp); changed(); markPresets();
    });
  });
}
function syncInputs(except){
  document.querySelectorAll("[data-k]").forEach(inp=>{ if(inp===except) return; const c=CTL[inp.dataset.k], v=P[c.id];
    if(inp.type==="checkbox") inp.checked=!!v; else if(inp.tagName==="SELECT") inp.value=String(v); else inp.value=+(v/(c.scale||1)).toFixed(4); });
}
/* 시나리오: 여러 개를 함께 켤 수 있고, 같은 변수를 바꾸는 시나리오끼리는 함께 켤 수 없음 */
const presetVal=(k,v)=>{ const c=CTL[k]; return c&&c.scale? v*c.scale : v; };
const presetOn=i=>{ const pr=PRESETS[i]; const ks=Object.keys(pr.p); return ks.length>0 && ks.every(k=>{ const a=P[k], b=presetVal(k,pr.p[k]); return typeof b==="number"? Math.abs(+a-b)<1e-6 : String(a)===String(b); }); };
const presetClash=(i,j)=>i!==j && Object.keys(PRESETS[i].p).some(k=>k in PRESETS[j].p);
function buildPresets(){
  const box=document.getElementById("presets"); let lastG=null, wrap=box;
  PRESETS.forEach((pr,i)=>{
    if(pr.grp!==lastG){ wrap=document.createElement("div"); wrap.className="pgrp"; if(pr.grp) wrap.innerHTML=`<span class="grp">${pr.grp}</span>`; box.appendChild(wrap); lastG=pr.grp; }
    const b=document.createElement("button"); b.textContent=pr.n; b.dataset.i=i;
    b.onclick=()=>{
      if(i===0){ P=Object.assign({},DEFAULTS); }
      else if(presetOn(i)){ for(const k in pr.p) P[k]=DEFAULTS[k]; if("shareAuto" in pr.p) P.share=DEFAULTS.share; }
      else { if(PRESETS.some((q,j)=>j>0 && presetOn(j) && presetClash(i,j))) return; for(const k in pr.p) P[k]=presetVal(k,pr.p[k]); }
      syncInputs(); changed(); markPresets(); };
    wrap.appendChild(b); });
  box.insertAdjacentHTML("beforeend",'<div class="note" id="presetNote"></div>');
}
function markPresets(){
  const on=PRESETS.map((_,i)=>i>0 && presetOn(i));
  const isDefault = Object.keys(DEFAULTS).every(k=>{ const a=P[k], b=DEFAULTS[k]; return typeof b==="number"? Math.abs(+a-b)<1e-6 : String(a)===String(b); });
  document.querySelectorAll("#presets button").forEach(b=>{ const i=+b.dataset.i;
    if(i===0){ b.classList.toggle("sel", isDefault); b.disabled=false; b.title="모든 변수를 기본값으로 되돌립니다."; return; }
    const block = PRESETS.map((q,j)=>j).filter(j=>on[j] && presetClash(i,j));
    b.classList.toggle("sel", on[i]); b.disabled = !on[i] && block.length>0;
    b.title = on[i]? "다시 누르면 이 시나리오만 해제됩니다." : block.length? `‘${block.map(j=>PRESETS[j].n).join("’, ‘")}’와(과) 같은 변수를 바꾸므로 함께 선택할 수 없습니다. 먼저 해제하세요.` : "다른 시나리오와 함께 켤 수 있습니다.";
  });
  const names=PRESETS.filter((_,i)=>on[i]).map(p=>p.n);
  const n=document.getElementById("presetNote");
  if(n) n.textContent = isDefault? "기본안 적용 중 — 시나리오는 여러 개를 함께 켤 수 있고, 같은 묶음 안에서는 하나만 고를 수 있습니다." : names.length? `적용 중: ${names.join(" + ")}${Object.keys(DEFAULTS).some(k=>!(k==="share"&&P.shareAuto) && !PRESETS.some((pr,i)=>on[i]&&k in pr.p) && String(P[k])!==String(DEFAULTS[k]))?" + 직접 조정한 값":""} — 다시 누르면 해제됩니다.` : "직접 조정한 값 사용 중 — 시나리오를 켜면 그 변수만 바뀝니다.";
}
function showTab(t){ document.querySelectorAll("#rtabs button").forEach(b=>b.classList.toggle("act",b.dataset.tab===t)); document.querySelectorAll(".tabpane").forEach(p=>p.classList.toggle("act",p.id==="rt-"+t)); hideTip(); renderCharts(target||shown);
  if(t==="link" && root.RetireLink) root.RetireLink.render(document.getElementById("rt-link"), { P, SIM, lab, relabel });
  if(t==="check" && root.RetireCheck) root.RetireCheck.render(document.getElementById("rt-check"), checkCtx()).then(a=>{ if(a){ ACT=a; renderCharts(target||shown); } }); }
document.querySelectorAll("#rtabs button").forEach(b=>b.onclick=()=>showTab(b.dataset.tab));

/* ---------------- 트윈 애니메이션 ---------------- */
let shown=null, target=null, animStart=0;
function snapshotSeries(S){
  const d=S.defl, k=REAL? (i=>1/d(2026+i)) : (()=>1);
  const o=S.out;
  return {
    F: o.F.map((v,i)=>Math.max(v,0)*k(i)), RA: o.RA.map((v,i)=>v*k(i)),
    H: o.house.map((v,i)=>Math.max(v-o.mort[i]-o.hdebt[i],0)*k(i)), hinc:o.hinc.map((v,i)=>v/d(2026+i)),
    cashF: o.F.map(v=>v), need:o.need.map((v,i)=>v/d(2026+i)), pen:o.pen.map((v,i)=>v/d(2026+i)), wd:o.wd.map((v,i)=>v/d(2026+i)), div:o.div.map((v,i)=>v/d(2026+i)), irp:o.irp.map((v,i)=>v/d(2026+i)), prin:o.prin.map((v,i)=>v/d(2026+i)), short:o.short.map((v,i)=>v/d(2026+i))
  };
}
function lerpObj(a,b,t){ const r={}; for(const k in b){ r[k]= a&&a[k]? b[k].map((v,i)=>a[k][i]+(v-a[k][i])*t) : b[k]; } return r; }
let SIM=null;
function changed(){
  if(P.shareAuto && P.jointOn){ const a=autoShare(P); if(a!==P.share){ P.share=a; syncInputs(); } }
  saveState();
  SIM = simulate(P);
  const next = snapshotSeries(SIM);
  const from = shown ? lerpObj(shown, target||next, Math.min(1,(performance.now()-animStart)/380)) : null;
  shown = from || next; target = next; animStart = performance.now();
  renderStatic();
  requestAnimationFrame(tick);
}
function tick(now){
  const t=Math.min(1,(now-animStart)/380), e=1-Math.pow(1-t,3);
  const cur = lerpObj(shown, target, e);
  renderCharts(cur);
  if(t<1) requestAnimationFrame(tick); else shown = target;
}

/* ---------------- KPI & 정적 요소 ---------------- */
function renderStatic(){
  const S=SIM, p=P; queueMicrotask(()=>relabel(ROOT));
  const req = requiredReturn(p);
  const goal = p.legacyGoal, end = S.atGoal, gA = S.goalAgeEff;
  const ok = !S.depleteAge && end>=goal;
  const reqOk = req!==null && req<=p.rAcc;
  const reqTxt = req===null? "15% 초과" : req.toFixed(1)+"%";
  const st = S.settle||{short:0,loan:0,cap:0};
  // 헤드라인
  document.getElementById("headline").innerHTML = S.depleteAge
    ? `지금 계획이면 금융자산이 <em>${S.depleteAge}세</em>에 바닥납니다. 목표는 ${gA}세에 ${fE(goal)}${gA<p.endAge?`, ${p.endAge}세까지 유지`:""}입니다.`
    : (ok ? `지금 계획이면 ${gA}세에 <em>${fE(end)}</em>이 남아 목표(${fE(goal)})를 달성합니다.${gA<p.endAge?` ${p.endAge}세에는 ${fE(S.atEnd)}이 남습니다.`:""}`
          : `지금 계획이면 ${gA}세에 <em>${fE(end)}</em>이 남아 목표(${fE(goal)})에 ${fE(goal-end)} 모자랍니다.`);
  document.getElementById("headSub").textContent = `월 ${p.goalMonthly}만원 → ${p.lateAge}세부터 ${p.lateMonthly}만원(현재가치) · 본인 ${p.retireMe}세·아내 ${p.retireWife}세 은퇴 · 적립기 실질수익률 ${p.rAcc.toFixed(1)}% · 입주 후 연 ${(p.saveAfter).toLocaleString()}만원 저축${p.saveGrowth?` (연 ${p.saveGrowth}% 증액)`:""} 기준. 금액은 현재 물가 기준입니다.`;
  // KPI
  document.getElementById("kpis").innerHTML = `
   <div class="kpi link" data-go="flow"><span class="go">상세 ›</span><div class="l">${p.retireMe}세 은퇴 시 금융자산</div><div class="v">${fE(S.atRetire)}</div><div class="d">퇴직금 포함 · 남은 주담대 상환 후</div></div>
   <div class="kpi link" data-go="inc"><span class="go">상세 ›</span><div class="l">${gA}세 시점 금융자산</div><div class="v">${(S.depleteAge&&S.depleteAge<=gA)? "고갈":fE(end)}</div><div class="d"><span class="badge ${ok?"good":"bad"}">${ok?"✓ 목표 달성":"⚠ 목표 미달"}</span> 목표 ${fE(goal)}${S.depleteAge?` · ${S.depleteAge}세 고갈`:""}</div></div>
   <div class="kpi link" data-go="flow"><span class="go">상세 ›</span><div class="l">목표에 필요한 적립기 수익률</div><div class="v">${reqTxt}</div><div class="d"><span class="badge ${reqOk?"good":"bad"}">${reqOk?"✓":"⚠"} 가정 ${p.rAcc.toFixed(1)}%</span> · 실질</div></div>
   <div class="kpi link" data-go="redev"><span class="go">상세 ›</span><div class="l">${P.moveInYear} 입주 정산</div><div class="v">${st.short>0? "−"+fE(st.short) : "부족 없음"}</div><div class="d">잔금대출 ${fE(S.moveLoan)} (한도 ${fE(S.moveCap)}) · 월 ${Math.round(S.moveLoanPmt/12).toLocaleString()}만원</div></div>`;
  document.querySelectorAll(".kpi[data-go]").forEach(k=>k.onclick=()=>showTab(k.dataset.go));
  // 알림: 입주권 단계 증여
  { const GI=giftInfo(p); const on = p.jointOn && p.giftYear<P.moveInYear;
    const html = on ? `<b>📢 확인 필요 — 입주권 상태 지분 증여 (${p.giftYear}년, 아내 ${p.share}%)</b><br>
      증여가액 약 ${fM(GI.gv)}${GI.est?" (입주권 시가 자동 추정)":""} · 6억 공제 안에서 최대 지분 약 ${GI.maxShare}%${p.shareAuto?` → <b>${p.share}%</b>로 자동 설정 (6억에서 여유 ${fM(p.giftBuffer)} 남긴 지분과 아내 자금 한도 중 작은 쪽)`:""} · 취득세 약 ${fM(GI.acq)}${GI.gtax>0?` · 증여세 약 ${fM(GI.gtax)}`:""}<br>
      ${(()=>{ const WF=wifeFund(p); return `아내 자금: 아내 몫 납부 약 ${fM(WF.need)} → ${WF.ok?`가능 (가장 빠듯한 ${WF.minY}년에도 약 ${fM(WF.min)} 남음)`:`<b style="color:var(--critical)">${WF.minY}년에 약 ${fM(-WF.min)} 모자람</b>`} · 아내 자금으로 감당 가능한 지분 약 <b>${WF.maxShare}%</b><br>`; })()}
      ${p.giftYear<p.startYear?`착공(${p.startYear}년) 전 증여라 <b>멸실 전 주택 상태</b>일 수 있어요 — 기존 집 매도 잔금 뒤(1세대 1주택)라야 배우자 증여 예외로 취득세 중과(12%)를 피합니다.<br>`:`착공(${p.startYear}년) 무렵 이후라 멸실된 <b>토지 상태</b> 증여로 보고 취득세 약 4%로 계산했어요.<br>`}
      <ol><li><b>사업시행자·관할 시청 서면 확인</b>: 투기과열지구에서 관리처분인가 뒤 증여는 도시정비법상 '양수'에 포함되고, 국토부는 공유자 간 지분 변경도 지위양도 제한으로 봅니다. 적용되면 <b>아내 지분이 현금청산</b>될 수 있어요. 공공시행 사업에도 적용되는지, 배우자 증여가 허용되는지 먼저 확인</li>
      <li>공유 입주권의 <b>대표자 지정</b>, 명의 변경 시기와 필요 서류, 분양 계약서 변경 절차</li>
      <li><b>입주권 평가액</b>: 감정평가·매매사례로 증여가액 확인 (자동 추정은 참고용)</li>
      <li><b>단순증여</b>로 계산: 이주비 대출은 남편 단독 채무로 두고(대출 기관 담보 동의), 신탁등기가 있으면 해제·이전·재신탁 절차 확인. 이후 아내 지분 분담금은 <b>아내 돈</b>으로 (남편 돈으로 내면 추가 증여)</li>
      <li>${p.contractYear>p.giftYear?`<b>조합원 분양 계약(${p.contractYear}년) 전</b> 증여 — 낸 분담금이 평가액에 들어가기 전이라 같은 6억으로 지분을 더 줄 수 있어요. 분양 계약서를 공동명의로 쓰는 절차를 사업시행자에 확인`:"계약금을 낸 뒤라 낸 분담금만큼 평가액이 올라갑니다"} · 증여 신고는 증여일이 속한 달 말일부터 3개월 안에</li></ol>` : "";
    document.getElementById("alertSum").innerHTML = html; const at=document.getElementById("alertTax"); if(at) at.innerHTML = html; }
  // 점검 결과
  const items=[];
  const add=(good,txt,tab)=>items.push(`<li><span class="ic ${good?"ok":"no"}">${good?"✓":"!"}</span><span>${txt}${tab?` <a data-go="${tab}">보기</a>`:""}</span></li>`);
  add(ok, S.depleteAge? `${S.depleteAge}세에 금융자산 고갈${S.depleteAge>gA?` (목표 나이 ${gA}세 이후, 계획 종료 ${p.endAge}세 전)`:""} — 저축 증액·은퇴 시점·생활비 조정 필요` : (ok? `${gA}세에 ${fE(end)} 남음 (목표 ${fE(goal)})${gA<p.endAge?` · ${p.endAge}세 ${fE(S.atEnd)}`:""}` : `${gA}세 잔액이 목표보다 ${fE(goal-end)} 적음`), "inc");
  if(p.hiOn||p.propTaxOn){ const T=txSummary(S); add(true, `세금·건보료 따로 계산 중 — 은퇴 후 건보료 월 ${T.hiR}~${T.hiMax}만, 보유세 연 ${T.ptR}만 (지금 돈). 예비비 ${p.buffer}%(월 ${Math.round(p.goalMonthly*p.buffer/100)}만)와 겹치는 만큼 예비비를 낮춰도 됩니다`, "inc"); }
  add(reqOk, req===null? "목표 달성에 필요한 수익률이 15%를 넘음" : `필요 수익률 ${req.toFixed(1)}% ${reqOk?"≤":">"} 가정 ${p.rAcc.toFixed(1)}%`, "flow");
  add(st.short<=0, st.short>0? `${P.moveInYear} 입주 때 약 ${fE(st.short)} 부족 — 잔금대출 한도 ${fE(st.cap)}(시세 ${fE(p.newValue)} 기준)` : `${P.moveInYear} 입주 정산 가능 (잔금대출 ${fE(S.moveLoan)})`, "redev");
  if(S.minCash.v<0 && S.minCash.y<P.moveInYear) add(false, `${S.minCash.y}년 말 현금 ${fE(S.minCash.v)} — 분담금 납부 시점 자금 부족`, "redev");
  if(p.moveMode==="B") add(S.buyShort<=0, `${p.move2Year}년 갈아타기 (${fE(newPriceOf(p))}): ${S.buyShort>0?`<b>매수 자금 약 ${fE(S.buyShort)}(명목) 부족</b>${(()=>{const rs=reqSaveForMove(p); return rs===null?" (저축만으로는 불가)":` — 메우려면 연 저축 약 ${rs.toLocaleString()}만원 필요`;})()} · `:""}양도세 약 ${fE(S.taxPaid||0)}, 주담대 ${fE(S.buyLoan)} (규제 한도 ${fE(S.buyCap)})${S.buyCredit>0?` + 신용대출 ${fE(S.buyCredit)} (${creditDesc(p,S)})`:""}`, "tax");
  else if(p.moveMode==="A") add(true, `${p.move2Year}년 학군지 전세 이사 (자산 변화 없음)`, "tax");
  if(p.moveMode==="B" && p.saveBoostOn) add(true, S.boost>0? `이사 전 증액 저축: ${P.moveInYear}~${p.move2Year-1}년 매년 <b>${Math.round(S.boost).toLocaleString()}만원</b>을 더 모아 매수 부족을 메움 (총 ${fE(S.boost*(p.move2Year-P.moveInYear))}, 이사 후엔 원래 저축)` : `이사 전 증액 저축: 부족분이 없어 더 모을 필요 없음`);
  { const alt = simulate(p,{retMethod: p.retMethod==="pension"?"lump":"pension"});
    const pen = p.retMethod==="pension"? S : alt, lump = p.retMethod==="pension"? alt : S;
    const gain = pen.atEnd - lump.atEnd;
    add(p.retMethod==="pension", p.retMethod==="pension"
      ? `퇴직연금 연금 수령: 세금 합계 약 ${fE(S.retTaxPaid)} · 일시금 대비 ${p.endAge}세 잔액 ${gain>=0?"+":""}${fM(gain)}`
      : `퇴직금 일시금 수령: 세금 약 ${fE(S.retTaxPaid)} · 연금 수령으로 바꾸면 ${p.endAge}세 잔액 ${gain>=0?"+":""}${fM(gain)}`, "inc"); }
  if(p.jointOn){ const sy=sellYearOf(p), sale=p.newValue*Math.pow(1+pct(p.houseGrowth), sy-P.moveInYear); const GI=giftInfo(p), gt=GI.cost;
    if(GI.gtax>0) add(false, `공동명의 증여가액 ${fM(GI.gv)} — 6억 초과로 증여세 약 ${fM(GI.gtax)} (6억 이내 최대 지분 약 ${GI.maxShare}%)`, "tax");
    if(!soldOf(p)) add(false, `공동명의했지만 재개발 집 매도 계획이 없음 — 증여 비용 ${fM(gt)}만 발생, 양도세 절세 효과 없음`, "tax");
    else { const net = cgt(p,sale,sy,false) - cgt(p,sale,sy,true) - gt; add(net>=0, net>=0? `공동명의 순효과 +${fM(net)} (${sy}년 매도 기준)` : `공동명의가 ${sy}년 매도 기준 ${fM(-net)} 손해 (증여 비용 > 절세)`, "tax"); } }
  if(p.jointOn && soldOf(p) && within10(p, sellYearOf(p))) add(!p.carryOver, `증여 후 10년 안(${sellYearOf(p)}년) 매도 — 1세대 1주택 비과세 요건(일시적 2주택 포함)을 갖춰야 배우자 이월과세가 배제됩니다. 세무사 확인 필요${p.carryOver?" (지금은 이월과세 적용으로 계산 중)":""}`, "tax");
  if(p.jointOn && p.giftYear<P.moveInYear) add(false, `입주권 단계(${p.giftYear}년) 지분 증여 — 투기과열지구 지위양도 제한(현금청산 위험)·분양 자격 유지를 사업시행자·관할 시청에 서면으로 먼저 확인 (위 알림 참고)`, "tax");
  if(p.jointOn){ const WF=wifeFund(p); add(WF.ok, WF.ok? `아내 자금 점검: 아내가 낼 돈 약 ${fM(WF.need)} — 감당 가능 (아내 자금 기준 최대 지분 약 ${WF.maxShare}%)` : `아내 자금 부족: 아내가 낼 돈 약 ${fM(WF.need)} 중 ${WF.minY}년에 약 ${fM(-WF.min)} 모자람 → 지분 ${WF.maxShare}% 이하로 줄이거나 기존 집 대금을 아내 몫으로 더 남기기`, "tax"); }
  { const BF=babyFlows(p); let worst={y:null,v:0}, tot=0; for(const y in BF){ const b=BF[y], d=b.wife+b.hus+b.gov+b.cost; if(+y>P.save1End&&+y<P.moveInYear){ tot+=d; if(d<worst.v) worst={y:+y,v:d}; } }
    if(p.kids>0) add(tot>=0, tot>=0? `출산·육아휴직 영향: 분담금 저축 기간 합계 +${Math.round(tot).toLocaleString()}만원 (지원금이 소득 감소를 상쇄)` : `출산·육아휴직으로 ${P.save1End+1}~${P.moveInYear-1} 저축 약 ${Math.round(-tot).toLocaleString()}만원 감소${worst.y?` (최대 ${worst.y}년 ${Math.round(-worst.v).toLocaleString()}만원)`:""}`, "redev"); }
  if(p.rentDeposit>0 && p.oldSaleYear<P.moveInYear){ const k0=simulate(p,{rentDeposit:0}); const d=(S.settle.short-k0.settle.short);
    add("i",`월세 보증금 ${fE(p.rentDeposit)}: ${p.oldSaleYear}년 기존 집 대금에서 넣고 ${P.moveInYear}년 입주 때 돌려받음 — 월세 연 약 ${Math.round(p.rentDeposit*pct(p.rentConv)).toLocaleString()}만원 절감(전환율 ${p.rentConv}%), ${P.moveInYear} 입주 부족액 ${d<=0?"−":"+"}${fM(Math.abs(d))}. 그동안 계약금 등에 쓸 현금이 줄어드니 <b>전세보증금 반환보증</b> 가입과 입주 일정에 맞춘 계약 기간 확인`, "redev"); }
  if(p.hsMode!=="keep" || p.hpOn){ const k0=simulate(p,{hsMode:"keep",hpOn:false}); const d=S.atEnd-k0.atEnd, dn=S.nwEnd-k0.nwEnd;
    add(!S.depleteAge, `${hsLabel(p)} (${p.hsYear}년): 계속 거주 대비 ${p.endAge}세 금융자산 ${d>=0?"+":""}${fE(d)}, 집 포함 순자산 ${dn>=0?"+":""}${fE(dn)}${S.depleteAge?` · ${S.depleteAge}세 고갈`:""}`, "inc"); }
  const gTot=S.giftTotal; if(p.kids>0 && p.giftRounds>0) add(true, `자녀 증여 합계 약 ${fE(gTot)} (명목, ${p.giftFunding==="saving"?"저축에서 차감":"별도 재원"})`, "flow");
  document.getElementById("checks").innerHTML=items.join("");
  document.querySelectorAll(".checks a[data-go]").forEach(a=>a.onclick=()=>showTab(a.dataset.go));
  // 캡션
  const nwCap = `${REAL?"현재 물가 기준(실질)":"명목"} 금액. 주택은 입주(${P.moveInYear}) 이후 시세에서 대출을 뺀 순자산이고, 퇴직연금은 은퇴 때 금융자산으로 합쳐집니다.${pinned?" 점선 = 비교선으로 고정해 둔 총자산.":""}`;
  document.getElementById("capSum").textContent = nwCap.replace("퇴직연금은 은퇴 때 금융자산으로 합쳐집니다", P.retMethod==="pension"?"퇴직연금(IRP)은 은퇴 후 연금으로 나눠 받으며 줄어듭니다":"퇴직연금은 은퇴 때 일시금으로 금융자산에 합쳐집니다")+" 마우스를 올리면 연도별 값이 보입니다.";
  document.getElementById("capNW").textContent = nwCap.replace("퇴직연금은 은퇴 때 금융자산으로 합쳐집니다", P.retMethod==="pension"?"퇴직연금(IRP)은 은퇴 후 연금으로 나눠 받으며 줄어듭니다":"퇴직연금은 은퇴 때 일시금으로 금융자산에 합쳐집니다");
  document.getElementById("capCash").textContent = `분담금 현금 납부와 기존 집 매도로 보유 현금이 어떻게 움직이는지 보여줍니다. 0 아래로 내려가면 그 기간에 별도 자금이 필요합니다.`;
  document.getElementById("warnCash").textContent = S.minCash.v<0? `⚠ ${S.minCash.y}년 말 약 ${fE(-S.minCash.v)} 부족 — 기존 집 매도 시점·잔금대출 한도·우리사주 매도를 조합해 메워야 합니다.` : "";
  { const o=S.out, a=o.wd.reduce((x,v)=>x+v,0), dv=o.div.reduce((x,v)=>x+v,0);
    const firstPrin = o.prin.findIndex((v,i)=>i>=S.R-2026 && v>1);
    document.getElementById("capInc").textContent = `현재 물가 기준 연간 금액. 목표선 = 월 ${p.goalMonthly}만원(${p.lateAge}세부터 ${p.lateMonthly}만원) + 여유 ${p.buffer}%. 국민연금은 ${P.birthYear+p.penAge}년 10월부터. 퇴직연금은 ${p.retMethod==="pension"?`IRP에서 ${p.payYears}년에 걸쳐 나눠 받고(연간 수령한도 적용)`:"은퇴 때 일시금으로 받아 금융자산에 합쳤고"}, 금융자산 인출의 ${a>0?Math.round(dv/a*100):0}%를 배당·이자로 충당하며, ${firstPrin>=0?`원금 인출은 ${2026+firstPrin}년(${2026+firstPrin-P.birthYear}세)부터 시작`:"원금 인출 없이 배당·이자만으로 충당"}됩니다.`; }
  document.getElementById("capSens").textContent = `다른 변수는 그대로 두고 입주 후~은퇴 전 실질수익률만 바꿨을 때의 ${gA}세 금융자산(실질). 가로선 = 목표 ${fE(goal)}.`;
  document.getElementById("capTax").textContent = `입주(${P.moveInYear}) 후 거주기간에 따라 매도할 때의 추정 양도세(지방세 포함, 공동명의는 증여 취득세·증여세 포함). 파란 음영 = 검토 중인 매도 시점. ${p.taxRegime==="new"?"2026 개편안":"현행"} 기준, 시세는 입주 시 ${fE(p.newValue)}에서 연 ${p.houseGrowth}%씩 변합니다.`;
  // 정산표
  if(S.settle){ const t=S.settle; const row=(a,b,bold)=>`<tr${bold?' style="font-weight:700"':""}><td>${a}</td><td>${fE(b)}</td></tr>`;
    document.getElementById("settle").innerHTML=`<div class="row2"><table class="data"><tr><th>내야 할 돈</th><th>금액</th></tr>${row("잔금 (분담금 25%)",t.bal)}${row("이주비 대출 상환",t.migr)}${row("중도금 대출 상환 (분담금 40%)",t.midLoan)}${row("중도금 후불 이자",t.midInt)}${row("취득세·등기 (추정)",t.acq)}${row("합계",t.need,1)}</table>
    <table class="data"><tr><th>마련 방법</th><th>금액</th></tr>${row("보유 현금 사용",t.cash)}${row(`잔금대출 (한도 ${fE(t.cap)})`,t.loan)}${row("부족분",t.short,1)}<tr><td colspan="2" style="text-align:left;color:var(--text-secondary);font-weight:400">시세 15억 이하면 한도 6억, 15~25억 4억, 25억 초과 2억(현행 규제). ⑦에서 한도를 직접 지정해 볼 수 있습니다.</td></tr></table></div>`; }
  // 출산·육아 영향 표
  { const BF=babyFlows(p), ys=Object.keys(BF).map(Number).filter(y=>y<=2034).sort((a,b)=>a-b);
    const base=y=> y<=P.save1End? p.save2728 : (y<P.moveInYear? p.save2932 : p.saveAfter);
    const f=v=>(v>=0?"+":"")+Math.round(v).toLocaleString();
    let tot=0;
    const rows=ys.map(y=>{ const b=BF[y], d=b.wife+b.hus+b.gov+b.cost; tot+= (y>P.save1End&&y<P.moveInYear)? d:0; return `<tr><td>${y}</td><td>${f(b.wife)}</td><td>${f(b.hus)}</td><td>${f(b.gov)}</td><td>${f(b.cost)}</td><td style="font-weight:700;color:${d<0?"var(--critical)":"var(--good-text)"}">${f(d)}</td><td>${Math.round(base(y)+d).toLocaleString()}</td></tr>`; }).join("");
    document.getElementById("capBaby").textContent = p.kids? `아내 세후 월급 약 ${Math.round(p.wifeSalary*0.82/12)}만원 기준. 휴직 급여(2026년: 1~3개월 250만·4~6개월 200만·7개월 이후 160만원 상한, 6+6이면 첫 6개월 최대 450만원)와 0~1세 지원금을 반영했습니다. 단위 만원. 분담금 저축 기간(${P.save1End+1}~${P.moveInYear-1}) 합계 영향 ${f(tot)}만원.` : "자녀 수가 0이면 영향이 없습니다.";
    document.getElementById("babyTbl").innerHTML = p.kids? `<table class="data"><tr><th>연도</th><th>아내 소득 변화</th><th>본인 소득 변화</th><th>0~1세 지원금</th><th>추가 양육비</th><th>저축 변화</th><th>예상 실제 저축</th></tr>${rows}</table>` : ""; }
  // 이사 요약
  document.getElementById("moveSum").innerHTML = p.moveMode==="B"
    ? `${p.move2Year}년에 재개발 집(예상 시세 ${fE(p.newValue*Math.pow(1+pct(p.houseGrowth),p.move2Year-P.moveInYear))})을 팔고 ${fE(newPriceOf(p))}(매도가 ${p.newPremium>=0?"+":""}${fE(p.newPremium)}) 주택을 매수합니다. 양도세 약 ${fE(S.taxPaid||0)}, 주담대 ${fE(S.buyLoan)}(규제 한도 ${fE(S.buyCap)} — ${capRuleText(p)})${S.buyCredit>0?` + 신용대출 ${fE(S.buyCredit)}(${creditDesc(p,S)})`:""}, 취득세·중개비 약 ${fE(newPriceOf(p)*0.04)}.${p.jointOn? (()=>{ const sale=p.newValue*Math.pow(1+pct(p.houseGrowth),p.move2Year-P.moveInYear), solo=cgt(p,sale,p.move2Year,false), GI=giftInfo(p), valid=p.giftYear<=p.move2Year; const net=solo-(S.taxPaid||0)-GI.cost;
      return valid? ` <b>공동명의 반영</b>(${p.giftYear}년 아내 ${p.share}% 증여): 재개발 집 양도세 단독명의 ${fM(solo)} → ${fM(S.taxPaid||0)}, 증여 취득세${GI.gtax>0?"·증여세":""} ${fM(GI.cost)} → 이 매도 기준 순효과 ${net>=0?"+":"−"}${fM(Math.abs(net))}. 새 집도 같은 지분으로 산다고 보고${p.hsMode==="down"&&p.hsYear>p.move2Year?`, ${p.hsYear}년 다운사이징 양도세도 나눠 계산합니다(단독 ${fM(S.hsTaxSolo)} → ${fM(S.hsTax)})`:" 계산합니다"}.` : ` 공동명의 증여(${p.giftYear}년)가 이사(${p.move2Year}년)보다 늦어 이번 매도에는 효과가 없습니다.`; })() : ""}${S.buyShort>0?(()=>{ const rs=reqSaveForMove(p), yrs=p.move2Year-P.moveInYear; return ` <b style="color:var(--critical)">매수 시점에 약 ${fE(S.buyShort)}(명목)이 모자랍니다.</b> ${rs===null? "저축만으로는 메울 수 없는 금액입니다." : `이를 저축으로 메우려면 ${P.moveInYear}년부터 이사 전까지 ${yrs}년간 매년 <b>약 ${rs.toLocaleString()}만원</b>(지금 계획 ${p.saveAfter.toLocaleString()}만원보다 연 ${(rs-p.saveAfter).toLocaleString()}만원 더${p.saveGrowth?`, 이후 매년 ${p.saveGrowth}% 증액 유지`:""})을 저축해야 합니다. 모인 돈에는 적립기 수익률(③)이 붙는다고 봤습니다.`} 양가 지원 없이 진행하는 기준입니다.`; })():""} 그 결과 ${p.retireMe}세 금융자산은 ${fE(S.atRetire)}입니다.`
    : p.moveMode==="A" ? `${p.move2Year}년에 재개발 집을 전세로 주고 학군지 전세로 이사합니다. 자산은 그대로지만, 전세 준 기간은 개편안 기준 장특공 거주기간에 들어가지 않습니다.` : `학군지 이사 없이 재개발 집에 계속 거주하는 기준입니다. ⑧에서 A안·B/C안을 선택해 비교해 보세요.`;
  legend("lgSum", [["금융자산","--s1"],["퇴직연금 (DC·IRP)","--s2"],["주택 순자산","--s3"]].concat(pinned?[["비교선 (고정한 결과)","dash"]]:[]).concat(ACT?[["실적 (가계부 금융자산)","dot"]]:[]));
  legend("lgNW", [["금융자산","--s1"],["퇴직연금 (DC·IRP)","--s2"],["주택 순자산","--s3"]].concat(pinned?[["비교선 (고정한 결과)","dash"]]:[]).concat(ACT?[["실적 (가계부 금융자산)","dot"]]:[]));
  legend("lgInc", [["국민연금","--s4"]].concat(S.out.hinc.some(v=>v>0)?[["집에서 나오는 돈 (월세·주택연금)","--s3"]]:[]).concat([["배당·이자","--s1"],["퇴직연금 (세후)","--s2"],["원금 인출","--s7"],["부족분","short"]]));
  legend("lgTax", p.jointOn? [["단독명의","--s7"],["공동명의","--s5"]] : [["단독명의","--s7"]]);
  renderTimeline(); renderSens(); renderTax(); renderSell(); renderHS(); renderSave(); renderTable(); setCursor(cursorYear, true);
}
/* ---------------- 시기별 저축액 ---------------- */
function renderSave(){
  const S=SIM, p=P, sv=S.out.sv, ys=Object.keys(sv).map(Number).sort((a,b)=>a-b);
  const r100 = v => Math.round(v/10)*10;
  const fmtW = v => Math.round(v).toLocaleString();
  const fAmt = v => Math.abs(v)>=E ? fE(v) : Math.round(v).toLocaleString()+"만";
  // 차트
  const svg=document.getElementById("chSave"), W=900,H=220,m={l:52,r:12,t:12,b:26};
  const vals=ys.map(y=>sv[y].total), bases=ys.map(y=>sv[y].base);
  const hi=Math.max(...vals,...bases,100)*1.12, lo=Math.min(0,...vals)*1.1;
  const fr=frame(svg,W,H,m,ys[0]-0.5,ys[ys.length-1]+0.5,lo,hi,t=>t===0?"0":(t/1000).toLocaleString()+"천",niceTicks(ys[0],ys[ys.length-1],8).map(Math.round));
  const bw=Math.max(2,(W-m.l-m.r)/ys.length-4);
  ys.forEach((y,i)=>{ const x=fr.x(y)-bw/2;
    el("rect",{x,y:fr.y(Math.max(bases[i],0)),width:bw,height:Math.max(0,fr.y(0)-fr.y(Math.max(bases[i],0))),fill:css("--grid"),rx:2},fr.g);
    const v=vals[i], top=fr.y(Math.max(v,0)), bot=fr.y(Math.min(v,0));
    el("rect",{x:x+bw*0.18,y:top,width:bw*0.64,height:Math.max(0,bot-top),fill:v<bases[i]-1?css("--s2"):css("--s1"),rx:2},fr.g); });
  hoverLayer(svg,fr,ys[0],ys[ys.length-1],(evt,y)=>{ const r=sv[y]; if(!r) return;
    showTip(evt,`<div class="t">${y}년 · ${y-P.birthYear}세</div><div class="r"><span>기본 저축</span><b>${fmtW(r.base)}만</b></div>${r.adj.map(([n,v])=>`<div class="r"><span>${n}</span><b>${v>0?"+":""}${fmtW(v)}만</b></div>`).join("")}<div class="r"><span>실제 저축</span><b>${fmtW(r.total)}만</b></div>`); });
  legend("lgSave",[["기본 저축 (계획)","--grid"],["실제 저축","--s1"],["계획보다 줄어든 해","--s2"]]);
  // 시기별 묶음
  const sig = y => JSON.stringify([r100(sv[y].base), sv[y].adj.map(([n,v])=>[n,r100(v)]), r100(sv[y].total)]);
  const groups=[]; ys.forEach(y=>{ const g=groups[groups.length-1]; if(g && g.sig===sig(y) && g.to===y-1){ g.to=y; } else groups.push({from:y,to:y,sig:sig(y)}); });
  let tot=0;
  const rows=groups.map(g=>{ const r=sv[g.from], n=g.to-g.from+1, sum=ys.filter(y=>y>=g.from&&y<=g.to).reduce((a,y)=>a+sv[y].total,0); tot+=sum;
    const why = r.adj.length? r.adj.map(([nm,v])=>`${nm} <b style="color:${v<0?"var(--critical)":"var(--good-text)"}">${v>0?"+":""}${fmtW(v)}만</b>`).join("<br>") : (g.from>=P.birthYear+p.retireWife ? "아내 은퇴 후 추가 저축" : (g.from>=P.moveInYear ? "없음 (대출 상환액은 이미 빠진 금액)" : "없음"));
    return `<tr><td>${g.from===g.to? g.from : `${g.from}~${g.to}`}<br><span style="color:var(--text-secondary);font-size:11.5px">${g.from-P.birthYear}${g.to>g.from?`~${g.to-P.birthYear}`:""}세 · ${n}년</span></td><td>${r.base?fmtW(r.base)+"만":"0"}</td><td style="text-align:left">${why}</td><td><b>${r.total?fmtW(r.total)+"만":"0"}</b></td><td>${sum?fAmt(sum):"0"}</td></tr>`; }).join("");
  document.getElementById("saveTbl").innerHTML = `<table class="data"><tr><th>시기</th><th>기본 저축 (연)</th><th style="text-align:left">저축을 바꾸는 요인</th><th>실제 연 저축</th><th>기간 합계</th></tr>${rows}<tr><td><b>합계</b></td><td></td><td></td><td></td><td><b>${fAmt(tot)}</b></td></tr></table>`;
  document.getElementById("capSave").innerHTML = `그때 돈(명목) 기준 연간 저축입니다. ${P.moveInYear}년 입주 후 저축 ${fmtW(p.saveAfter)}만원에는 잔금대출 상환액(월 약 ${Math.round(S.moveLoanPmt/12).toLocaleString()}만원)이 이미 빠져 있고, 갈아탄 뒤 원리금이 그보다 늘어난 만큼만 뺍니다.${p.saveGrowth?` 입주 후 저축은 매년 ${p.saveGrowth}% 늘어납니다.`:""} 자녀 증여는 ${p.giftFunding==="saving"?"저축에서 뺍니다":"'별도 재원'이라 저축에서 빼지 않습니다"}. 막대에 마우스를 올리면 그해 내역이 보입니다.`;
  // 큰 현금 흐름
  const cv=S.out.cev;
  document.getElementById("cevTbl").innerHTML = cv.length? `<table class="data"><tr><th>연도</th><th style="text-align:left">항목</th><th>그때 돈</th><th>지금 돈</th></tr>${cv.map(e=>`<tr><td>${e.y} (${e.y-P.birthYear}세)</td><td style="text-align:left">${e.t.replace("{a}", fE(e.a))}</td><td style="color:${e.v<0?"var(--critical)":"var(--good-text)"};font-weight:700">${e.v>0?"+":""}${fAmt(e.v)}</td><td>${e.v>0?"+":""}${fAmt(e.v/S.defl(e.y))}</td></tr>`).join("")}</table>` : "";
}
/* ---------------- 은퇴 후 집 활용 비교 ---------------- */
function hsLabel(o){ return o.hsMode==="keep"? (o.hpOn?"계속 거주 + 주택연금":"계속 거주") : o.hsMode==="down"? (o.hpOn?"다운사이징 + 주택연금":"다운사이징") : "반전세 스왑"; }
function renderHS(){
  const p=P, y=p.hsYear, age=y-P.birthYear, defl=SIM.defl;
  const v0 = (p.moveMode==="B" && y>p.move2Year) ? newPriceOf(p)*Math.pow(1+pct(p.houseGrowth), y-p.move2Year) : p.newValue*Math.pow(1+pct(p.houseGrowth), y-P.moveInYear);
  const opts=[{hsMode:"keep",hpOn:false},{hsMode:"down",hpOn:false},{hsMode:"down",hpOn:true},{hsMode:"swap",hpOn:false}];
  const curKey=hsLabel(p);
  const rows=opts.map(o=>{ const PP=Object.assign({},p,o), S=simulate(PP), req=requiredReturn(PP);
    const inc = S.hsIncReal? Math.round(S.hsIncReal/12).toLocaleString()+"만원" : "—";
    const hpNote = o.hpOn? (S.hpJoinY? ` (${S.hpJoinY-P.birthYear}세 가입)` : S.hpElig===false? " (가입 불가)" : "") : "";
    return `<tr class="${hsLabel(o)===curKey?"sel":""}"><td style="text-align:left">${hsLabel(o)}${hpNote}</td><td>${S.hsCash==null?"—":fE(S.hsCash)}</td><td>${inc}</td><td>${S.depleteAge?`<b style="color:var(--critical)">${S.depleteAge}세</b>`:"없음"}</td><td>${S.depleteAge?"0":fE(S.atEnd)}</td><td>${fE(S.nwEnd)}</td><td>${req===null?"15% 초과":req<=-1.99?"−2% 이하 (여유)":req.toFixed(1)+"%"}</td></tr>`; }).join("");
  document.getElementById("capHS").innerHTML = `${y}년(${age}세) 실행 기준 · 그때 집 시세 약 ${fE(v0)}(명목, 현재가치 ${fE(v0/defl(y))}) · 옮겨 갈 집은 그 ${p.smallRatio}%인 약 ${fE(v0*p.smallRatio/100)}(명목, 현재가치 ${fE(v0*p.smallRatio/100/defl(y))}) · 표 금액은 현재가치입니다. 선택한 방식은 굵게 표시됩니다.`;
  document.getElementById("hsTbl").innerHTML = `<table class="data hs"><tr><th style="text-align:left">방식</th><th>실행 때 손에 쥐는 돈</th><th>집에서 나오는 돈 (월)</th><th>금융자산 고갈</th><th>${p.endAge}세 금융자산</th><th>${p.endAge}세 순자산 (집 포함)</th><th>목표 달성 필요 수익률</th></tr>${rows}</table>`;
  // 메모
  const S=SIM, n=[]; const add=(k,t)=>n.push(`<li><span class="ic ${k==="ok"?"ok":k==="no"?"no":"in"}">${k==="ok"?"✓":k==="no"?"!":"i"}</span><span>${t}</span></li>`);
  const kidAge = y-P.birth2Year;
  add(kidAge>=20?"ok":"no", `${y}년에 막내는 ${kidAge}세${kidAge<20?" — 아직 학령기라 이사·면적 축소가 부담될 수 있습니다":", 첫째는 "+(y-P.birth1Year)+"세라 집을 줄이기 좋은 시점입니다"}.`);
  if(p.moveMode==="B" && y<=p.move2Year) add("no", `⑧ 갈아타기 연도(${p.move2Year}년) 이후로 실행 연도를 잡아야 반영됩니다.`);
  const dS=simulate(Object.assign({},p,{hsMode:"down",hpOn:false}));
  add("i", `다운사이징 시 양도세 약 ${fM(dS.hsTax)}(명목) — 1주택 비과세라도 12억 초과분은 과세되고, ${p.taxRegime==="new"?"개편안은 거주 10년이면 장특공 80%(공제 10억 한도)":"현행은 보유·거주 각 10년이면 80%"}입니다. 새 집 취득세·중개비로 약 ${fM(dS.hsSale*p.smallRatio/100*0.04)}가 나갑니다.`);
  const hS=simulate(Object.assign({},p,{hsMode:"down",hpOn:true}));
  if(hS.hpJoinY) add("ok", `주택연금: ${hS.hpJoinY-P.birthYear}세에 가입하면 매달 약 ${Math.round(hS.hpPay).toLocaleString()}만원(명목, 가입 당시 현재가치 ${Math.round(hS.hpPay/defl(hS.hpJoinY)).toLocaleString()}만원)을 평생 받습니다. 금액이 고정이라 물가가 오르면 실질 가치는 줄어듭니다.`);
  else add("no", `주택연금: 옮겨 간 집의 공시가격이 기준(현재 12억, 물가만큼 오른다고 가정)을 넘어 가입할 수 없습니다. 옮겨 갈 집 비율을 낮추거나 가입 기준 변화를 확인하세요.`);
  { const smallNom = v0*p.smallRatio/100*Math.pow(1+pct(p.houseGrowth), Math.max(0,(P.birthYear+p.hpAge)-y)); if(smallNom*0.7>120000) add("i", `가입 기준이 지금처럼 <b>명목 12억</b>에 묶여 있으면, ${p.hpAge}세 때 작은 집(시세 약 ${fE(smallNom)}) 공시가격이 기준을 넘어 가입이 어렵습니다. 2023년에 9억→12억으로 올린 적이 있지만 앞으로 오를지는 알 수 없습니다.`); }
  const wS=simulate(Object.assign({},p,{hsMode:"swap",hpOn:false}));
  add("i", `반전세 스왑: 고가주택(기준시가 12억 초과) 1채의 월세는 비과세가 아니어서 소득세를 내고, 임대소득 때문에 건강보험 피부양자 자격을 잃거나 지역보험료가 오를 수 있습니다. 입력한 부담률 ${p.rentTax}%를 뺀 월 순수입은 약 ${wS.hsIncReal?Math.round(wS.hsIncReal/12).toLocaleString():0}만원(현재가치)입니다.`);
  add("i", `반전세 스왑의 위험: 돌려줘야 할 보증금(약 ${fE(wS.hsSale*pct(p.jeonseRatio)*pct(p.depositPct)/defl(y))}, 현재가치)이 생기고, 내 전세금도 남의 집에 묶입니다. 토지거래허가구역이 유지되면 세입자가 있는 동안 팔기 어렵고, 집값이 떨어지면 역전세 부담이 생깁니다.`);
  document.getElementById("hsNotes").innerHTML=n.join("");
}
function legend(id, items){
  document.getElementById(id).innerHTML = items.map(([n,c])=> c==="dot"? `<span><i style="background:var(--surface-1);border:2px solid var(--text-primary);border-radius:50%;width:9px;height:9px"></i>${n}</span>` : c==="dash"? `<span><i class="dash"></i>${n}</span>` : c==="short"? `<span><i style="background:transparent;outline:1.5px dashed var(--critical);outline-offset:-1.5px"></i>${n}</span>` : `<span><i style="background:var(${c})"></i>${n}</span>`).join("");
}

/* ---------------- 차트 공통 ---------------- */
function frame(svg, W, H, m, xMin, xMax, yMin, yMax, yFmt, xTicks){
  svg.innerHTML="";
  const x = v => m.l + (v-xMin)/(xMax-xMin)*(W-m.l-m.r);
  const y = v => H-m.b - (v-yMin)/(yMax-yMin||1)*(H-m.t-m.b);
  const g = el("g",{},svg);
  niceTicks(yMin,yMax,5).forEach(t=>{ el("line",{x1:m.l,x2:W-m.r,y1:y(t),y2:y(t),stroke:css(t===0?"--axis":"--grid"),"stroke-width":1},g); el("text",{x:m.l-6,y:y(t)+4,"text-anchor":"end","font-variant-numeric":"tabular-nums"},g,yFmt(t)); });
  (xTicks||niceTicks(xMin,xMax,8)).forEach(t=>{ el("text",{x:x(t),y:H-m.b+16,"text-anchor":"middle"},g,t); });
  el("line",{x1:m.l,x2:W-m.r,y1:H-m.b,y2:H-m.b,stroke:css("--axis")},g);
  return {x,y,g,W,H,m};
}
function hoverLayer(svg, fr, xMin, xMax, onMove){
  const r = el("rect",{x:fr.m.l,y:fr.m.t,width:fr.W-fr.m.l-fr.m.r,height:fr.H-fr.m.t-fr.m.b,fill:"transparent"},svg);
  r.addEventListener("mousemove",evt=>{ const pt=svg.createSVGPoint(); pt.x=evt.clientX; pt.y=evt.clientY; const loc=pt.matrixTransform(svg.getScreenCTM().inverse()); const v=Math.round(xMin+(loc.x-fr.m.l)/(fr.W-fr.m.l-fr.m.r)*(xMax-xMin)); const yy=Math.max(xMin,Math.min(xMax,v)); onMove(evt,yy); });
  r.addEventListener("mouseleave",hideTip);
}
function cursorLine(svg, fr, yr, id, inRange){
  let c = svg.querySelector("#"+id);
  if(!c){ c = el("line",{id, stroke:css("--text-primary"),"stroke-width":1,"stroke-dasharray":"3 3",opacity:0.55,"pointer-events":"none"},svg); }
  c.setAttribute("x1",fr.x(yr)); c.setAttribute("x2",fr.x(yr)); c.setAttribute("y1",fr.m.t); c.setAttribute("y2",fr.H-fr.m.b);
  c.setAttribute("visibility", inRange===false? "hidden":"visible");
}
const FR = {};

/* ---------------- 1. 자산 구성 ---------------- */
function renderNW(cur, svgId, key, summary){
  svgId=svgId||"chNW"; key=key||"nw";
  const svg=document.getElementById(svgId), W=900,H=summary?330:320,m={l:52,r:16,t:summary?30:14,b:28};
  const tot = cur.F.map((v,i)=>v+cur.RA[i]+cur.H[i]);
  const yMax = Math.max(...tot, ...(pinned?pinned:[0]))*1.08/E;
  const fr = frame(svg,W,H,m,2026,2097,0,Math.max(yMax,1),t=>t+"억",[2026,P.moveInYear,2040,2050,2057,2062,2070,2080,2090,2097]);
  FR[key]=fr;
  const layers=[["F","--s1"],["RA","--s2"],["H","--s3"]];
  let base = YEARS.map(()=>0);
  layers.forEach(([k,c])=>{
    const top = base.map((b,i)=>b+cur[k][i]);
    let d = "M"+YEARS.map((yr,i)=>`${fr.x(yr)},${fr.y(top[i]/E)}`).join("L");
    d += "L"+YEARS.slice().reverse().map((yr,j)=>{ const i=YEARS.length-1-j; return `${fr.x(yr)},${fr.y(base[i]/E)}`; }).join("L")+"Z";
    el("path",{d,fill:css(c),"fill-opacity":0.85,stroke:css("--surface-1"),"stroke-width":2,"stroke-linejoin":"round"},fr.g);
    base = top;
  });
  if(ACT){ const pts=Object.values(ACT.years).filter(r=>r.y>=2026 && !r.finEnd.unknown);
    pts.forEach(r=>{ const xv=Math.max(2026, r.partial? r.y-1+r.frac : r.y), v=REAL? r.finEnd.v/SIM.defl(xv) : r.finEnd.v;
      el("circle",{cx:fr.x(xv),cy:fr.y(Math.max(v,0)/E),r:4.5,fill:css("--surface-1"),stroke:css("--text-primary"),"stroke-width":2},fr.g); }); }
  if(pinned){ el("path",{d:"M"+YEARS.map((yr,i)=>`${fr.x(yr)},${fr.y(pinned[i]/E)}`).join("L"),fill:"none",stroke:css("--text-primary"),"stroke-width":2,"stroke-dasharray":"6 4",opacity:0.7},fr.g); }
  // 목표 마커
  const endY=P.birthYear+SIM.goalAgeEff, gl = REAL? P.legacyGoal : P.legacyGoal*SIM.defl(endY);
  el("circle",{cx:fr.x(endY),cy:fr.y(gl/E),r:5,fill:css("--surface-1"),stroke:css("--text-primary"),"stroke-width":2},fr.g);
  el("text",{x:fr.x(endY)-8,y:fr.y(gl/E)-9,"text-anchor":"end",style:`fill:${css("--text-primary")}`},fr.g,`목표 ${SIM.goalAgeEff}세 `+fE(gl));
  if(!summary){ el("text",{x:fr.x(SIM.R)+4,y:m.t+10},fr.g,"은퇴");
  el("line",{x1:fr.x(SIM.R),x2:fr.x(SIM.R),y1:m.t,y2:H-m.b,stroke:css("--axis"),"stroke-dasharray":"2 3"},fr.g); }
  hoverLayer(svg,fr,2026,2097,(evt,yr)=>{ if(!summary) setCursor(yr); const i=yr-2026;
    showTip(evt,`<div class="t">${yr}년 · ${yr-P.birthYear}세</div>
     <div class="r"><span><i style="background:var(--s1)"></i>금융자산</span><b>${fE(cur.F[i])}</b></div>
     <div class="r"><span><i style="background:var(--s2)"></i>퇴직연금 (IRP·DC)</span><b>${fE(cur.RA[i])}</b></div>
     <div class="r"><span><i style="background:var(--s3)"></i>주택 순자산</span><b>${fE(cur.H[i])}</b></div>
     <div class="r"><span>합계</span><b>${fE(cur.F[i]+cur.RA[i]+cur.H[i])}</b></div>${pinned?`<div class="r"><span>비교선</span><b>${fE(pinned[i])}</b></div>`:""}`); });
  if(summary){ SIM.out.events.filter(e=>["in","r","pen","mv","pc","hs"].includes(e.k)).forEach((e,j)=>{ const xx=fr.x(e.y); el("line",{x1:xx,x2:xx,y1:m.t-4,y2:H-m.b,stroke:css("--axis"),"stroke-dasharray":"2 3"},fr.g); el("text",{x:xx,y:j%2? m.t-18:m.t-6,"text-anchor":"middle",style:`fill:${css("--text-primary")}`},fr.g,`${e.t} ’${String(e.y).slice(2)}`); }); }
  else cursorLine(svg,fr,cursorYear,"cNW");
}
/* ---------------- 2. 재개발 현금 ---------------- */
function renderCash(cur){
  const svg=document.getElementById("chCash"), W=900,H=300,m={l:46,r:12,t:16,b:28};
  const ys=YEARS.filter(y=>y<=(P.moveInYear+4)), vals=ys.map(y=>cur.cashF[y-2026]/E);
  const lo=Math.min(0,...vals)*1.15, hi=Math.max(...vals)*1.15;
  const fr=frame(svg,W,H,m,2026,(P.moveInYear+4),lo,hi,t=>t+"억",YEARS.filter(y=>y%2===0&&y<=P.moveInYear+4));
  FR.cash=fr;
  if(lo<0) el("rect",{x:m.l,y:fr.y(0),width:W-m.l-m.r,height:fr.y(lo)-fr.y(0),fill:css("--critical"),"fill-opacity":0.07},fr.g);
  el("path",{d:"M"+ys.map((y,i)=>`${fr.x(y)},${fr.y(vals[i])}`).join("L"),fill:"none",stroke:css("--s1"),"stroke-width":2,"stroke-linejoin":"round"},fr.g);
  const evs=SIM.out.events.filter(e=>e.y<=(P.moveInYear+4) && ["pc","c","m","in"].includes(e.k));
  evs.forEach((e,j)=>{ const v=cur.cashF[e.y-2026]/E; el("circle",{cx:fr.x(e.y),cy:fr.y(v),r:4.5,fill:css("--s1"),stroke:css("--surface-1"),"stroke-width":2},fr.g); const below = fr.y(v) < (m.t+30); el("text",{x:Math.min(fr.x(e.y),W-m.r-30),y:below? fr.y(v)+18 : fr.y(v)-10,"text-anchor":"middle",style:`fill:${css("--text-primary")}`},fr.g,e.t); });
  hoverLayer(svg,fr,2026,(P.moveInYear+4),(evt,yr)=>{ setCursor(yr); const i=yr-2026; const evn=SIM.out.events.filter(e=>e.y===yr).map(e=>e.t).join(", ");
    showTip(evt,`<div class="t">${yr}년 말</div><div class="r"><span><i style="background:var(--s1)"></i>보유 현금</span><b>${fE(cur.cashF[i])}</b></div>${evn?`<div class="r"><span>이벤트</span><b>${evn}</b></div>`:""}`); });
  cursorLine(svg,fr,Math.min(cursorYear,(P.moveInYear+4)),"cCash",cursorYear<=(P.moveInYear+4));
}
/* ---------------- 3. 은퇴 후 재원 ---------------- */
function renderInc(cur){
  const svg=document.getElementById("chInc"), W=900,H=320,m={l:46,r:12,t:12,b:28};
  const R=SIM.R, endY=P.birthYear+P.endAge, ys=YEARS.filter(y=>y>=R && y<=endY);
  const needR = ys.map(y=>cur.need[y-2026]/E);
  const hi=Math.max(...needR,0.1)*1.15;
  const fr=frame(svg,W,H,m,R-0.5,endY+0.5,0,hi,t=>t+"억",niceTicks(R,endY,6).map(Math.round));
  FR.inc=fr;
  const bw=Math.max(1.5,(W-m.l-m.r)/(ys.length)-3);
  ys.forEach(y=>{ const i=y-2026; const x=fr.x(y)-bw/2; let b=0;
    [["pen","--s4"],["hinc","--s3"],["div","--s1"],["irp","--s2"],["prin","--s7"]].forEach(([k,c])=>{ const v=cur[k][i]/E; if(v<=0) return; el("rect",{x,y:fr.y(b+v),width:bw,height:Math.max(0,fr.y(b)-fr.y(b+v)-(b>0?0:0)),fill:css(c),stroke:css("--surface-1"),"stroke-width":b>0?1:0},fr.g); b+=v; });
    const s=cur.short[i]/E; if(s>0.001) el("rect",{x:x+0.75,y:fr.y(b+s),width:Math.max(0,bw-1.5),height:Math.max(0,fr.y(b)-fr.y(b+s)),fill:"none",stroke:css("--critical"),"stroke-width":1.2,"stroke-dasharray":"2 2"},fr.g);
  });
  el("path",{d:"M"+ys.map((y,i)=>`${fr.x(y)-bw/2},${fr.y(needR[i])}L${fr.x(y)+bw/2},${fr.y(needR[i])}`).join("M"),stroke:css("--text-primary"),"stroke-width":1.5,fill:"none"},fr.g);
  el("text",{x:fr.x(ys[0])-bw/2,y:fr.y(needR[0])-6,"text-anchor":"start",style:`fill:${css("--text-primary")}`},fr.g,"목표 "+needR[0].toFixed(2)+"억/년");
  { const li=ys.findIndex(y=>y-P.birthYear>=P.lateAge); if(li>0) el("text",{x:W-m.r,y:fr.y(needR[li])-6,"text-anchor":"end",style:`fill:${css("--text-primary")}`},fr.g,`${P.lateAge}세부터 ${needR[li].toFixed(2)}억/년`); }
  hoverLayer(svg,fr,R,endY,(evt,yr)=>{ setCursor(yr); const i=yr-2026;
    showTip(evt,`<div class="t">${yr}년 · ${yr-P.birthYear}세 (실질/년)</div><div class="r"><span><i style="background:var(--s4)"></i>국민연금</span><b>${fE(cur.pen[i])}</b></div>${cur.hinc[i]>0?`<div class="r"><span><i style="background:var(--s3)"></i>집에서 나오는 돈</span><b>${fE(cur.hinc[i])}</b></div>`:""}<div class="r"><span><i style="background:var(--s1)"></i>배당·이자</span><b>${fE(cur.div[i])}</b></div><div class="r"><span><i style="background:var(--s2)"></i>퇴직연금 (세후)</span><b>${fE(cur.irp[i])}</b></div><div class="r"><span><i style="background:var(--s7)"></i>원금 인출</span><b>${fE(cur.prin[i])}</b></div><div class="r"><span>부족분</span><b>${fE(cur.short[i])}</b></div><div class="r"><span>목표</span><b>${fE(cur.need[i])}</b></div>`); });
  cursorLine(svg,fr,Math.max(R,Math.min(cursorYear,endY)),"cInc",cursorYear>=R&&cursorYear<=endY);
}
/* ---------------- 4. 민감도 ---------------- */
function renderSens(){
  const svg=document.getElementById("chSens"), W=900,H=260,m={l:50,r:14,t:14,b:30};
  const rs=[]; for(let r=1;r<=8.001;r+=0.25) rs.push(+r.toFixed(2));
  const vals=rs.map(r=>{ const s=simulate(P,{rAcc:r}); return {r, v: s.depleteAge? 0 : s.atGoal/E, dep:s.depleteAge}; });
  const hi=Math.max(...vals.map(v=>v.v), P.legacyGoal/E)*1.1;
  const fr=frame(svg,W,H,m,1,8,0,Math.max(hi,1),t=>t+"억",[1,2,3,4,5,6,7,8]);
  el("text",{x:W-m.r,y:fr.y(0)-6,"text-anchor":"end"},fr.g,"→ 적립기 실질수익률 (%)");
  const gy=fr.y(P.legacyGoal/E); el("line",{x1:m.l,x2:W-m.r,y1:gy,y2:gy,stroke:css("--text-primary"),"stroke-width":1.2,"stroke-dasharray":"5 4",opacity:0.7},fr.g);
  el("text",{x:m.l+4,y:gy-6,style:`fill:${css("--text-primary")}`},fr.g,"목표 "+fE(P.legacyGoal));
  const dep=vals.filter(o=>o.dep); if(dep.length){ const x1=fr.x(dep[0].r), x2=fr.x(dep[dep.length-1].r); el("rect",{x:x1,y:m.t,width:Math.max(0,x2-x1),height:fr.y(0)-m.t,fill:css("--critical"),"fill-opacity":0.07},fr.g); el("text",{x:(x1+x2)/2,y:m.t+14,"text-anchor":"middle",style:`fill:${css("--critical")}`},fr.g,`${P.endAge}세 전 자산 고갈 구간`); }
  el("path",{d:"M"+vals.map(o=>`${fr.x(o.r)},${fr.y(o.v)}`).join("L"),fill:"none",stroke:css("--s1"),"stroke-width":2},fr.g);
  const curV=simulate(P).atGoal/E;
  el("circle",{cx:fr.x(Math.min(8,Math.max(1,P.rAcc))),cy:fr.y(SIM.depleteAge?0:curV),r:5,fill:css("--s1"),stroke:css("--surface-1"),"stroke-width":2},fr.g);
  el("text",{x:fr.x(Math.min(8,Math.max(1,P.rAcc)))+8,y:fr.y(SIM.depleteAge?0:curV)-10,style:`fill:${css("--text-primary")}`},fr.g,`현재 ${P.rAcc.toFixed(1)}%`);
  hoverLayer(svg,fr,1,8,(evt)=>{ const pt=svg.createSVGPoint(); pt.x=evt.clientX; pt.y=evt.clientY; const loc=pt.matrixTransform(svg.getScreenCTM().inverse()); const r=Math.round((1+(loc.x-m.l)/(W-m.l-m.r)*7)*4)/4; const o=vals.find(v=>Math.abs(v.r-r)<0.01)||vals[0];
    showTip(evt,`<div class="t">실질수익률 ${o.r.toFixed(2)}%</div><div class="r"><span>${SIM.goalAgeEff}세 잔액</span><b>${o.dep?`${o.dep}세 고갈`:o.v.toFixed(1)+"억"}</b></div>`); });
}
/* ---------------- 5. 양도세 ---------------- */
function renderTax(){
  const svg=document.getElementById("chTax"), W=900,H=260,m={l:46,r:12,t:14,b:30};
  const yrs=[2,3,4,5,6,7,8,10,12];
  const val = y => P.newValue*Math.pow(1+pct(P.houseGrowth), y-P.moveInYear);
  const rows=yrs.map(k=>{ const y=P.moveInYear+k, s=val(y); return {k, y, s, solo:cgt(P,s,y,false), joint:P.jointOn? (y>=P.giftYear? cgt(P,s,y,true)+giftInfo(P).cost : null) : null}; });
  const hi=Math.max(...rows.map(r=>Math.max(r.solo, r.joint||0)))/E*1.15||1;
  const fr=frame(svg,W,H,m,-0.5,yrs.length-0.5,0,hi,t=>t+"억",[]);
  const slot=(W-m.l-m.r)/yrs.length, n=P.jointOn?2:1, bw=Math.min(28,(slot-16)/n);
  rows.forEach((r,i)=>{ const cx=fr.x(i);
    el("text",{x:cx,y:H-m.b+16,"text-anchor":"middle"},fr.g,r.k+"년");
    const sy = sellYearOf(P); if(r.y===sy || (i===rows.length-1 && sy>r.y) || (rows[i+1] && sy>r.y && sy<rows[i+1].y)) el("rect",{x:cx-slot/2+3,y:m.t,width:slot-6,height:H-m.t-m.b,rx:6,fill:css("--s1"),"fill-opacity":0.08},fr.g);
    if(P.jointOn && r.joint!=null && r.joint>r.solo){ el("text",{x:cx,y:fr.y(Math.max(r.solo,r.joint)/E)-8,"text-anchor":"middle",style:`fill:${css("--critical")};font-size:10.5px`},fr.g,"공동 손해"); }
    const bars=[["solo","--s7"]].concat(P.jointOn?[["joint","--s5"]]:[]);
    bars.forEach(([k,c],j)=>{ if(r[k]==null) return; const v=r[k]/E; const x=cx-(n*bw+(n-1)*2)/2+j*(bw+2); const h=fr.y(0)-fr.y(v);
      el("path",{d:`M${x},${fr.y(0)}V${fr.y(v)+Math.min(4,h)}Q${x},${fr.y(v)} ${x+Math.min(4,bw/2)},${fr.y(v)}H${x+bw-Math.min(4,bw/2)}Q${x+bw},${fr.y(v)} ${x+bw},${fr.y(v)+Math.min(4,h)}V${fr.y(0)}Z`,fill:css(c)},fr.g); });
    const hit=el("rect",{x:cx-slot/2,y:m.t,width:slot,height:H-m.t-m.b,fill:"transparent"},fr.g);
    hit.addEventListener("mousemove",evt=>showTip(evt,`<div class="t">거주 ${r.k}년 · ${r.y}년 매도</div><div class="r"><span>예상 시세</span><b>${fE(r.s)}</b></div><div class="r"><span><i style="background:var(--s7)"></i>단독명의</span><b>${fE(r.solo)}</b></div>${P.jointOn&&r.joint!=null?`<div class="r"><span><i style="background:var(--s5)"></i>공동명의 (+증여 취득세)</span><b>${fE(r.joint)}</b></div><div class="r"><span>공동명의 순효과</span><b>${r.solo-r.joint>=0?"+":""}${fE(r.solo-r.joint)}</b></div>`:""}`));
    hit.addEventListener("mouseleave",hideTip);
  });
}
function sellYearOf(p){ return p.moveMode==="B" ? p.move2Year : (p.hsMode==="down" ? p.hsYear : p.sellYear); }
const soldOf = p => p.moveMode==="B" || p.hsMode==="down";
function renderSell(){
  const p=P, sy=sellYearOf(p), live=liveYears(p,sy), hold=sy-2026;
  const sale=p.newValue*Math.pow(1+pct(p.houseGrowth), sy-P.moveInYear);
  const solo=cgt(p,sale,sy,false);
  const jointValid = p.jointOn && sy>=p.giftYear;
  const GI=giftInfo(p); const joint= jointValid? cgt(p,sale,sy,true) : null, giftTax=p.jointOn? GI.cost : 0;
  const net = jointValid? solo-(joint+giftTax) : -giftTax;
  const nextSolo = cgt(p, p.newValue*Math.pow(1+pct(p.houseGrowth), sy+1-P.moveInYear), sy+1, false);
  const rate = p.taxRegime==="new"? Math.min(live*8,80) : (live>=2? Math.min(hold*4,40)+Math.min(live*4,40) : Math.min(hold*2,30));
  document.getElementById("capSell").textContent = `${p.moveMode==="B"?"B안 이사 연도":(p.hsMode==="down"?"다운사이징 연도":"검토 연도")} ${sy}년 기준 · 예상 시세 ${fM(sale)} · 재개발 집 실거주 ${live}년${p.moveMode==="A"&&sy>p.move2Year?` (전세 준 ${sy-p.move2Year}년은 제외)`:""}. 검토 연도는 ⑨에서 바꿀 수 있습니다.`;
  const tbl = `<table class="data" style="margin-bottom:10px"><tr><th>구분</th><th>단독명의</th>${p.jointOn?"<th>공동명의</th>":""}</tr>
    <tr><td>양도세 (지방세 포함)</td><td>${fM(solo)}</td>${p.jointOn?`<td>${jointValid?fM(joint):"증여 전 매도"}</td>`:""}</tr>
    ${p.jointOn?`<tr><td>증여가액 (${GI.post?`${p.giftYear}년 시세 ${fM(GI.mv)} × ${p.share}%`:`${p.giftYear}년 입주권 ${fM(GI.mv)}${GI.est?"(추정)":""} × ${p.share}%`})</td><td>—</td><td>${fM(GI.gv)}</td></tr><tr><td>증여 취득세 (4%)${GI.gtax>0?" + 증여세(6억 초과분)":""}</td><td>—</td><td>${fM(giftTax)}</td></tr><tr style="font-weight:700"><td>공동명의 순효과</td><td colspan="2" style="color:${net>=0?"var(--good-text)":"var(--critical)"}">${net>=0?"+":""}${fM(net)} ${net>=0?"(절세)":"(손해)"}</td></tr>`:""}</table>`;
  const L=[]; const add=(lv,t)=>L.push(`<li><span class="ic ${lv==="ok"?"ok":(lv==="no"?"no":"")}">${lv==="ok"?"✓":(lv==="no"?"!":"i")}</span><span>${t}</span></li>`);
  if(live<2) add("no",`실거주 ${live}년 — 재개발 집은 조정대상지역에서 취득해 <b>2년 거주</b>를 채워야 1세대 1주택 비과세가 됩니다. 지금 팔면 차익 전체가 과세됩니다(${P.moveInYear+2}년 이후 매도 권장).`);
  else add("ok",`2년 거주 요건 충족 — 1세대 1주택 비과세. 시세 12억 초과분 차익만 과세합니다.`);
  if(p.taxRegime==="new"){ add(live>=10?"ok":"i",`장특공(개편안): 거주 ${live}년 × 8% = <b>${rate}%</b> 공제${live<10?` · 1년 더 살면 세금 약 ${fM(Math.max(0,solo-nextSolo))} 감소 (10년 거주 시 최대 80%)`:" (최대치)"}. 공제 한도 10억, 2029년부터 적용되는 정부안이라 국회 확정 여부를 확인해야 합니다.`); }
  else add("i",`장특공(현행): 보유 ${Math.min(hold,10)}년·거주 ${Math.min(live,10)}년 → ${rate}% 공제.`);
  if(p.moveMode==="A") add(sy>p.move2Year?"no":"i",`A안(전세 스왑): ${p.move2Year}년 이후 전세 준 기간은 개편안 장특공 거주기간에 들어가지 않습니다.${sy>p.move2Year?" 팔기 전 다시 들어와 살면 공제가 회복됩니다.":""} 세입자가 있으면 토지거래허가구역에서 매수자가 실거주할 수 없어 <b>전세 만기에 맞춰</b> 팔아야 합니다.`);
  else add("i",`토지거래허가구역이 유지되면 매수자는 실거주해야 하므로, 세입자가 있는 상태로는 팔기 어렵습니다.`);
  add("i",`새 집을 먼저 사고 재개발 집을 나중에 팔면 <b>새 집 취득일부터 3년 안에</b> 재개발 집을 팔아야 일시적 2주택 비과세가 유지됩니다. 규제지역 1주택자의 추가 주택 대출은 기존 주택 처분 조건이 붙을 수 있습니다.`);
  if(p.jointOn){
    if(p.moveMode!=="B" && sy>2097) add("no","");
    if(GI.post && GI.gtax>0) add("no",`증여가액 ${fM(GI.gv)}이 배우자 공제 6억을 넘어 <b>증여세 약 ${fM(GI.gtax)}</b>가 붙습니다. ${p.giftYear}년 시세 기준 6억 이내 최대 지분은 약 <b>${GI.maxShare}%</b>입니다.`);
    else if(GI.post) add("ok",`증여가액 ${fM(GI.gv)} — 배우자 공제 6억 이내 (6억 이내 최대 지분 약 ${GI.maxShare}%). 공제는 10년 합산이라 이후 큰 자금 이동도 함께 계산됩니다.`);
    else add(GI.gtax>0?"no":"ok",`입주권 단계 증여가액 ${fM(GI.gv)} (입주권 전체 ${fM(GI.mv)}${GI.est?" 자동 추정":""} × ${p.share}%) — ${GI.gtax>0?`6억 초과로 <b>증여세 약 ${fM(GI.gtax)}</b>`:"배우자 공제 6억 이내"}, 6억 이내 최대 지분 약 ${GI.maxShare}%. 준공 후 증여보다 평가액이 낮아 같은 공제로 더 큰 지분을 넘길 수 있습니다. 실제 평가는 감정·매매사례로 확인하세요.`);
    if(!jointValid) add("no",`매도 연도(${sy})가 증여 연도(${p.giftYear})보다 빨라 공동명의 효과가 없습니다.`);
    else if(net<0) add("no",`이 시점 매도면 공동명의가 <b>${fM(-net)} 손해</b>입니다 — 거주가 길어 장특공이 커지면 나눠 낼 세금 자체가 줄어, 증여 비용(${fM(giftTax)})을 회수하지 못합니다.`);
    else add("ok",`공동명의로 약 <b>${fM(net)} 절세</b> (증여 취득세 포함).`);
    if(!soldOf(p)) add("no",`위 절세는 <b>실제로 팔 때만</b> 생깁니다. 지금 시나리오(${p.moveMode==="A"?"A안":"이사 안 함"})처럼 재개발 집을 계속 보유하면 증여 비용 ${fM(giftTax)}만 나가고 양도세 절세는 실현되지 않습니다. 이 경우 공동명의 이점은 종부세(부부 각자 공제)·상속 분산 정도로 제한됩니다.`);
    if(within10(p, sy)){ const tN=cgt(p,sale,sy,true,false), tC=cgt(p,sale,sy,true,true);
      add(p.carryOver?"no":"i",`<b>증여 후 10년 안 매도</b> (${p.giftYear}년 증여 → ${sy}년 매도): 양도할 때 1세대 1주택 비과세 대상(일시적 2주택 포함)이면 이월과세를 적용하지 않는다고 보고 계산했습니다(${fM(tN)}). 다만 같은 세대 고가주택은 해석이 갈릴 수 있어, 12억 초과 과세분에 <b>이월과세</b>(아내 몫 취득가액·보유기간을 남편 것으로)를 적용하면 약 ${fM(tC)}(+${fM(Math.max(0,tC-tN))})입니다. 일시적 2주택 기간을 넘기는 등 <b>비과세 요건 자체를 못 갖추면</b> 12억 비과세가 사라져 세금이 훨씬 커지며, 이 경우는 시뮬레이터에 반영돼 있지 않습니다.${sy-p.giftYear===10?" 매도일이 증여등기 접수일로부터 10년이 지난 뒤면 이월과세 대상이 아닙니다.":""} ${p.carryOver?"지금은 ⑨에서 보수적 가정(이월과세 적용)으로 계산 중입니다.":"⑨의 '이월과세 보수적 가정'을 켜면 이 경우로 계산합니다."}`);
    } else add("ok",`증여(${p.giftYear}년) 후 10년이 지나 매도(${sy}년)하므로 배우자 이월과세 대상이 아닙니다.`);
    add("i",`아내 지분 매도 대금은 <b>아내 계좌로</b> 받아야 우회양도로 보지 않습니다.`);
  }
  { const S=SIM, i=Math.min(sy,2097)-2026; const m=S.out.mort[Math.max(0,i-(p.moveMode==="B"?1:0))]; if(m>1) add("i",`매도 시 남은 주담대 약 ${fM(m)}(명목)를 함께 상환합니다.`); }
  document.getElementById("sellBox").innerHTML = tbl + `<ul class="checks">${L.filter(x=>!x.includes("<span></span>")).join("")}</ul>`;
}
/* ---------------- 타임라인 ---------------- */
function renderTimeline(){
  const svg=document.getElementById("tl"), W=900,H=150,m={l:24,r:24};
  svg.innerHTML="";
  const x=v=>m.l+(v-2026)/(2097-2026)*(W-m.l-m.r);
  FR.tl={x};
  const evs=(STORE.events||[]).concat([{y:P.birth1Year,t:"첫째"},{y:P.birth2Year,t:"둘째"}].slice(0,P.kids)).concat(
    SIM.out.events.filter(e=>!["m"].includes(e.k)).map(e=>({y:e.y,t:e.t}))
  ).concat(P.dcYear?[{y:P.dcYear,t:"DC 전환"}]:[]).concat([{y:P.refundYear,t:"청산 환급"},{y:P.birthYear+P.endAge,t:P.endAge+"세"}]);
  evs.sort((a,b)=>a.y-b.y);
  el("line",{x1:m.l,x2:W-m.r,y1:58,y2:58,stroke:css("--axis"),"stroke-width":2},svg);
  // 구간 띠
  const band=(a,b,lbl,c)=>{ el("rect",{x:x(a),y:52,width:x(b)-x(a),height:12,rx:3,fill:css(c),"fill-opacity":0.25},svg); el("text",{x:(x(a)+x(b))/2,y:142,"text-anchor":"middle"},svg,lbl); };
  band(2027,P.moveInYear,"재개발·분담금","--s4"); band(P.moveInYear,SIM.R,"적립기","--s1"); band(SIM.R,P.birthYear+P.endAge,"은퇴기","--s2");
  const lanesY=[14,28,42,90,104,118], lastEnd=lanesY.map(()=>-1e9);
  const tw=t=>[...t].reduce((a,ch)=>a+(ch.charCodeAt(0)>255?10.5:6.2),0);
  evs.forEach(e=>{ const xx=x(e.y), label=`${e.t} ’${String(e.y).slice(2)}`, w=tw(label);
    let lane=lanesY.findIndex((ly,li)=>lastEnd[li] < xx-w/2-6); if(lane<0) lane=0;
    let ax=xx; if(ax-w/2<2) ax=w/2+2; if(ax+w/2>W-2) ax=W-2-w/2;
    lastEnd[lane]=ax+w/2;
    const ly=lanesY[lane], up=lane<3;
    el("line",{x1:xx,x2:xx,y1:up?ly+4:62,y2:up?54:ly-11,stroke:css("--grid"),"stroke-width":1},svg);
    el("circle",{cx:xx,cy:58,r:3.5,fill:css("--surface-1"),stroke:css("--text-primary"),"stroke-width":1.5},svg);
    el("text",{x:ax,y:ly,"text-anchor":"middle",style:`fill:${css("--text-primary")};font-size:10.5px`},svg,label);
  });
  const c=el("line",{id:"cTL",y1:4,y2:132,stroke:css("--text-primary"),"stroke-width":1.5,opacity:0.8},svg);
  c.setAttribute("x1",x(cursorYear)); c.setAttribute("x2",x(cursorYear));
}
/* ---------------- 표 ---------------- */
function renderTable(){
  const box=document.getElementById("tblNW");
  if(!showTable){ box.innerHTML=""; return; }
  const S=SIM, rows=[2026,2028,2030,P.moveInYear,2036,2040,2045,2050,2052,S.R,2062,2070,2080,2090,P.birthYear+P.endAge].filter((v,i,a)=>a.indexOf(v)===i).sort((a,b)=>a-b);
  const k=y=>REAL?1/S.defl(y):1;
  box.innerHTML=`<table class="data"><tr><th>연도 (나이)</th><th>금융자산</th><th>퇴직연금</th><th>주택 시세</th><th>주담대·보증금 등</th><th>합계 (순)</th></tr>`+
   rows.map(y=>{const i=y-2026,o=S.out; const F=Math.max(o.F[i],0)*k(y),RA=o.RA[i]*k(y),Hh=o.house[i]*k(y),M=(o.mort[i]+o.hdebt[i])*k(y); return `<tr><td>${y} (${y-P.birthYear}세)</td><td>${fE(F)}</td><td>${fE(RA)}</td><td>${fE(Hh)}</td><td>${fE(M)}</td><td>${fE(F+RA+Hh-M)}</td></tr>`;}).join("")+`</table>`;
}
/* ---------------- 커서 ---------------- */
function setCursor(yr, silent){
  cursorYear=yr;
  document.getElementById("rYear").value=yr;
  document.getElementById("yearLbl").textContent=`${yr}년 · ${yr-P.birthYear}세`;
  if(FR.tl){ const c=document.getElementById("cTL"); if(c){ c.setAttribute("x1",FR.tl.x(yr)); c.setAttribute("x2",FR.tl.x(yr)); } }
  if(FR.nw) cursorLine(document.getElementById("chNW"),FR.nw,yr,"cNW");
  if(FR.cash) cursorLine(document.getElementById("chCash"),FR.cash,Math.min(yr,(P.moveInYear+4)),"cCash",yr<=(P.moveInYear+4));
  if(FR.inc) cursorLine(document.getElementById("chInc"),FR.inc,Math.max(SIM.R,Math.min(yr,P.birthYear+P.endAge)),"cInc",yr>=SIM.R&&yr<=P.birthYear+P.endAge);
  const S=SIM, i=yr-2026, k=REAL?1/S.defl(yr):1, o=S.out;
  const evn=o.events.filter(e=>e.y===yr).map(e=>e.t).join(", ");
  document.getElementById("snap").innerHTML=`
   <div>금융자산<b>${fE(Math.max(o.F[i],0)*k)}</b></div><div>퇴직연금<b>${fE(o.RA[i]*k)}</b></div>
   <div>주택 시세<b>${fE(o.house[i]*k)}</b></div><div>주담대·보증금 등<b>${fE((o.mort[i]+o.hdebt[i])*k)}</b></div>
   <div>${yr>=S.R?"올해 자산 인출":"이벤트"}<b>${yr>=S.R?fE(o.wd[i]/S.defl(yr)):(evn||"—")}</b></div>`;
}
function txSummary(S){ const p=S.p, R=S.R, ys=Object.keys(S.out.tx).map(Number).filter(y=>y>=R && y<=P.birthYear+p.endAge);
  const hiM = ys.map(y=>(S.out.tx[y].hi||0)/S.defl(y)/12), pt = ys.map(y=>(S.out.tx[y].ptax||0)/S.defl(y));
  const sumR = (a,f)=>Object.keys(S.out.tx).map(Number).filter(f).reduce((t,y)=>t+a(y),0);
  return {hiR:Math.round(hiM[0]||0), hiMax:Math.round(Math.max(0,...hiM)), ptR:Math.round(pt[0]||0),
    hiTot: sumR(y=>(S.out.tx[y].hi||0)/S.defl(y), y=>y<=P.birthYear+p.endAge), ptTot: sumR(y=>(S.out.tx[y].ptax||0)/S.defl(y), y=>y<=P.birthYear+p.endAge),
    ptWork: sumR(y=>(S.out.tx[y].ptax||0)/S.defl(y), y=>y<R)}; }
function renderTxForecast(){
  const S=SIM, p=P, R=S.R, WR=S.WR, tx=S.out.tx, cap=document.getElementById("capTx"); if(!cap) return;
  if(!p.hiOn && !p.propTaxOn){ cap.innerHTML = "③ 묶음에서 '보유세를 따로 계산'·'건강보험료를 따로 계산'을 켜면 연도별 예측이 나옵니다. 지금은 예비비(%) 안에 들어 있다고 봅니다."; document.getElementById("txTbl").innerHTML=""; document.getElementById("txNotes").innerHTML=""; return; }
  const T=txSummary(S);
  cap.innerHTML = `지금 돈 기준 · 2026년 제도로 계산하고 기준 금액은 물가만큼 오른다고 가정했어요. 평생 합계: 보유세 약 <b>${fE(T.ptTot)}</b>(은퇴 전 ${fE(T.ptWork)}는 저축에서 차감) · 건보료 약 <b>${fE(T.hiTot)}</b>. 건보료율 ${p.hiRate}% · 공시가격 = 시세의 ${p.pubRatio}% · 건보 재산 과표 = 공시가격의 ${p.hiFmv}%.`;
  const ages=[...new Set([WR-P.birthYear, p.retireMe, p.retireMe+4, p.penAge, 70, p.lateAge, 90, p.endAge])].filter(a=>P.birthYear+a<=P.birthYear+p.endAge).sort((a,b)=>a-b);
  const rows = ages.map(a=>{ const y=P.birthYear+a, t=tx[y]||{}, d=S.defl(y);
    const hi = t.hiD? `${Math.round(t.hiD.total)}만 <span style="color:var(--text-secondary)">(소득 ${Math.round(t.hiD.inc)} · 재산 ${Math.round(t.hiD.prop)} · 요양 ${Math.round(t.hiD.ltc)})</span>` : (y<R && y>=WR ? (t.wifeDep? "아내 피부양자 ✓ (0)" : "—") : (y<R ? "직장가입자" : "—"));
    const fin = `${Math.round(t.finPP||0).toLocaleString()}만 ${t.finPP>1000?'<b style="color:var(--critical)">↑ 1,000만 초과</b>':""}`;
    return `<tr><td>${y} · ${a}세</td><td>${t.pub?fE(t.pub):"—"}</td><td>${Math.round(t.prop||0)}만</td><td>${Math.round(t.comp||0)}만 <span style="color:var(--text-secondary)">${t.how||""}</span></td><td style="text-align:left">${hi}</td><td>${fin}</td></tr>`; }).join("");
  document.getElementById("txTbl").innerHTML = `<table class="data"><tr><th>연도·나이</th><th>집 공시가격</th><th>재산세 (연)</th><th>종부세 (연)</th><th style="text-align:left">건보료 (월, 장기요양 포함)</th><th>일반계좌 배당·이자 1인당 (연)</th></tr>${rows}</table>`;
  const n=[]; const add=(k,t)=>n.push(`<li><span class="ic ${k==="ok"?"ok":k==="no"?"no":"in"}">${k==="ok"?"✓":k==="no"?"!":"i"}</span><span>${t}</span></li>`);
  const wy = Object.keys(tx).map(Number).filter(y=>y>=WR && y<R), wFail = wy.filter(y=>tx[y].wifeDep===false);
  if(p.hiOn && wy.length) add(wFail.length?"no":"ok", wFail.length? `아내 은퇴(${WR}) 뒤 ${wFail[0]}년부터 <b>피부양자 탈락</b> → 지역가입자 보험료를 저축에서 뺐어요. 아내 소득(일반계좌 이자·배당 1,000만 초과 시 전액·공적연금) 2,000만 이하, 아내 명의 재산 과표 5.4억 이하(소득 1,000만 이하면 9억)가 조건` : `아내 은퇴(${WR})~남편 은퇴(${R}): 남편 직장 피부양자 유지 가능 — 아내 명의 재산 과표 약 ${fE(tx[WR]?.wifeBase||0)} (5.4억 이하), 소득 2,000만 이하. 공동명의 지분을 키우면 이 과표도 커져요`);
  add("i", `남편 은퇴(${R}) 뒤 부부 모두 <b>지역가입자</b>: 보험료 대부분이 집(재산분)에서 나와요. 퇴직 후 최대 36개월은 <b>임의계속가입</b>(직장 때 본인부담분 유지)을 지역 보험료와 비교해 신청하세요`);
  const fin60 = tx[R]?.finPP||0;
  add(fin60>1000?"no":(fin60>800?"in":"ok"), `금융소득 문턱: 일반계좌 이자·배당이 1인당 연 1,000만을 넘으면 <b>전액</b>이 건보 소득에 잡혀요. ${R}년 1인당 약 ${Math.round(fin60).toLocaleString()}만 — 연금계좌·ISA 비중(지금 ${p.shelterPct}%)을 늘리거나 부부 명의로 나누면 피할 수 있어요. 2,000만을 넘으면 금융소득 종합과세도 붙어요`);
  add("i", `국민연금은 지역 건보 소득에 50% 반영돼요. 부부 각자 연 2,000만을 넘으면 나중에 자녀의 피부양자로도 못 올라가요. 사적연금(IRP·연금저축)은 지금은 빠지지만 포함 논의가 있어요${p.privPenHI?" — 지금 포함해서 계산 중":" ('사적연금도 반영' 체크로 미리 볼 수 있음)"}`);
  if(p.propTaxOn) add("i", `종부세: 공동명의는 각자 9억 공제, 또는 '1주택자 특례'(12억 공제 + 고령자·장기보유 공제 최대 80%) 중 유리한 쪽을 매년 9월에 신청해요. 표의 방식이 그해 더 유리한 쪽이에요`);
  add("i", `해외주식·해외 ETF를 일반계좌에서 팔면 양도차익 22%(연 250만 공제)가 붙는데 이 계산엔 빠져 있어요. 은퇴 자금은 연금계좌·ISA에서 굴리는 게 세금과 건보료 모두 유리해요`);
  document.getElementById("txNotes").innerHTML = n.join("");
}
function renderCharts(cur){ renderTxForecast(); if(!cur) return; renderNW(cur,"chSum","sum",true); renderNW(cur); renderCash(cur); renderInc(cur); }

/* ---------------- 이벤트 ---------------- */
document.querySelectorAll("#rtabs button").forEach(b=>b.onclick=()=>showTab(b.dataset.tab));
document.getElementById("rYear").addEventListener("input",e=>setCursor(+e.target.value));
document.getElementById("btnPlay").onclick=()=>{
  const b=document.getElementById("btnPlay");
  if(playing){ clearInterval(playing); playing=null; b.textContent="▶ 재생"; return; }
  let y=cursorYear>=2097?2026:cursorYear; b.textContent="❚❚ 정지";
  playing=setInterval(()=>{ y++; if(y>2097){ clearInterval(playing); playing=null; b.textContent="▶ 재생"; return; } setCursor(y); },110);
};
document.getElementById("swReal").onchange=e=>{ REAL=e.target.checked; pinned=null; document.getElementById("swPin").checked=false; shown=null; changed(); };
document.getElementById("swPin").onchange=e=>{ if(e.target.checked){ const s=snapshotSeries(SIM); pinned=s.F.map((v,i)=>v+s.RA[i]+s.H[i]); } else pinned=null; renderStatic(); renderCharts(target); };
document.getElementById("swTable").onchange=e=>{ showTable=e.target.checked; renderTable(); if(showTable) showTab("flow"); };
// 시나리오 저장·불러오기
const scenSel = document.getElementById("rScen");
function fillScen(){ scenSel.innerHTML = Object.keys(Object.assign({[STORE.active]:1}, STORE.items)).map(n=>`<option ${n===STORE.active?"selected":""}>${n.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}</option>`).join("");
  document.getElementById("rNote").textContent = STORE.base ? "" : " · 지금은 예시값입니다 — '파일 불러오기'로 개인 설정 파일을 불러오세요"; }
function useScenario(name){ STORE.active = name; P = withFacts(normalize(STORE.items[name], DEFAULTS)); pinned=null; document.getElementById("swPin").checked=false; fillScen(); syncInputs(); changed(); markPresets(); }
scenSel.onchange = ()=>useScenario(scenSel.value);
document.getElementById("btnSaveAs").onclick=()=>{ const n=(prompt("시나리오 이름 (예: 발표안, 보수안 700)", "")||"").trim(); if(!n) return;
  if(STORE.items[n] && !confirm(`'${n}' 시나리오를 지금 값으로 덮어쓸까요?`)) return;
  STORE.items[n] = Object.assign({}, P); STORE.active = n; fillScen(); persist(); };
document.getElementById("btnDelScen").onclick=()=>{ const names=Object.keys(STORE.items); if(names.length<=1){ alert("시나리오가 하나뿐이라 지울 수 없습니다."); return; }
  if(!confirm(`'${STORE.active}' 시나리오를 지울까요?`)) return; delete STORE.items[STORE.active]; useScenario(Object.keys(STORE.items)[0]); persist(); };
document.getElementById("btnExport").onclick=()=>{ const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([JSON.stringify(P,null,1)],{type:"application/json"})); a.download=`은퇴로드맵_${STORE.active}.json`; a.click(); };
document.getElementById("fileImport").addEventListener("change",e=>{ const f=e.target.files[0]; if(!f) return; e.target.value="";
  f.text().then(t=>{ let j; try{ j=JSON.parse(t); }catch(err){ alert("설정 파일을 읽을 수 없습니다."); return; }
    if(j && j.base){ // 개인 설정 묶음: 기본값·라벨·일정·시나리오
      STORE.base = j.base; STORE.labels = Object.assign({}, STORE.labels, j.labels||{}); STORE.events = j.events || STORE.events;
      DEFAULTS = normalize(STORE.base, root.RetireSchema.DEFAULTS);
      for(const n in (j.items||{})) STORE.items[n] = normalize(j.items[n], DEFAULTS);
      if(!Object.keys(STORE.items).length) STORE.items["기본"] = Object.assign({}, DEFAULTS);
      buildPanels(); relabel(ROOT); useScenario(j.active && STORE.items[j.active] ? j.active : Object.keys(STORE.items)[0]);
      alert("개인 설정을 불러와 드라이브에 저장했습니다."); return; }
    const n=(prompt("불러온 설정을 어떤 이름의 시나리오로 저장할까요?", f.name.replace(/\.json$/,""))||"").trim(); if(!n) return;
    STORE.items[n] = normalize(j, DEFAULTS); useScenario(n); });
});
// 기준 계획: 그 시점의 전체 입력값을 복사해 이름·날짜와 함께 이력으로 보관 (수정 불가)
const today = () => new Date().toISOString().slice(0,10);
document.getElementById("btnBaseline").onclick=()=>{
  const n=(prompt("기준 계획 이름", `${today().slice(0,7)} 기준 · ${STORE.active}`)||"").trim(); if(!n) return;
  if(STORE.baselines.some(b=>b.name===n)){ alert("같은 이름의 기준 계획이 있습니다. 다른 이름을 써 주세요."); return; }
  STORE.baselines.push({ name:n, date:today(), from:STORE.active, P:JSON.parse(JSON.stringify(P)) }); STORE.baselineSel = n; persist();
  alert(`'${n}'을(를) 기준 계획으로 고정했습니다. 계획 점검 탭에서 실적과 비교합니다.`); };
function checkCtx(){ return { P, SIM, STORE, DEFAULTS, normalize, withFacts, simulate, wifeFund, requiredReturn, lab, relabel, persist, frame, el, css, niceTicks, hoverLayer, showTip, hideTip, legend, fE }; }
document.getElementById("btnReset").onclick=()=>{ P=Object.assign({},DEFAULTS); pinned=null; document.getElementById("swPin").checked=false; syncInputs(); changed(); markPresets(); };

buildPanels(); buildPresets(); fillScen(); changed(); setCursor(cursorYear); markPresets(); relabel(ROOT);
if(root.RetireLink) root.RetireLink.latest({ P }).then(a=>{ ACT=a; renderStatic(); renderCharts(target||shown); }).catch(e=>console.error("실적 불러오기 실패", e));
clearTimeout(saveTimer); lastSaved = JSON.stringify(STORE); // 처음 열 때는 저장하지 않음
}
root.RetireUI = { mount };
})(window);
