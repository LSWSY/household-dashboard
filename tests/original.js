// 원본 시뮬레이터 HTML의 계산 엔진만 Node에서 불러온다 — 이식 전후 비교용.
// 원본 위치는 개인 픽스처(tests/fixtures/regression.local.json, 커밋 안 됨)의 originalPath 에 적는다.
const fs = require('fs'), vm = require('vm'), path = require('path');
function loadOriginal(file){
  if(!file || !fs.existsSync(file)) return null;
  const html = fs.readFileSync(file, 'utf8');
  const js = html.slice(html.indexOf('<script>')+8, html.indexOf('/* ---------------- 유틸'));
  const ctx = vm.createContext({});
  vm.runInContext(js + '\nconst fE = v => (v/E).toFixed(1)+"억";\n({simulate, requiredReturn, reqSaveForMove, boostFor, wifeFund, autoShare, DEFAULTS, PRESETS, CONTROLS})', ctx);
  return vm.runInContext('({simulate, requiredReturn, reqSaveForMove, boostFor, wifeFund, autoShare, DEFAULTS, PRESETS, CONTROLS})', ctx);
}
// 인수인계서 5절 표의 한 행
function row(S){
  const r3 = v => v==null ? null : Math.round(v/10000*1000)/1000;
  return { atRetire:r3(S.atRetire), atEnd:r3(S.atEnd), nwEnd:r3(S.nwEnd), depleteAge:S.depleteAge, settleShort:r3(S.settle.short),
    buyShort:r3(S.buyShort), taxPaid:r3(S.taxPaid), hsTax:r3(S.hsTax), cash2039:Math.round(S.out.F[13]), sv2045:Math.round(S.out.sv[2045].total) };
}
module.exports = { loadOriginal, row };
