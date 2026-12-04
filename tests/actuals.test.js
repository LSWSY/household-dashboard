// 가계부 실적 집계 — 합성 데이터로만 시험한다 (실제 값 없음)
const test = require('node:test'), assert = require('node:assert/strict');
const A = require('../retire/actuals.js');
const M = 1e4; // 만원 → 원
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} ≠ ${b}`);

function sample(){
  return {
    config: { assets: [{ id:'a1', name:'생활 통장' }, { id:'a2', name:'아내 투자계좌' }, { id:'a3', name:'IRP' }], liabilities: [{ id:'l1', name:'주담대' }] },
    balances: { assets: { a1: 1500*M, a2: 3300*M, a3: 500*M }, liabilities: { l1: 9000*M } },
    history: {
      asset: {
        a1: [{ date:'2025-03-01', value:1000*M, delta:1000*M, note:'항목 신규 등록' }, { date:'2026-12-01', value:1500*M, delta:500*M, note:'정리' }],
        a2: [{ date:'2025-12-20', value:2000*M, delta:2000*M, note:'항목 신규 등록' }, { date:'2026-06-30', value:3300*M, delta:1300*M, note:'평가액' }],
      },
      liability: { l1: [{ date:'2025-01-01', value:10000*M, delta:10000*M, note:'항목 신규 등록' }, { date:'2026-07-01', value:9000*M, delta:-1000*M, note:'상환' }] },
    },
    expenses: { 2026: {
      1: [{ person:'husband', kind:'저축', category:'적금', amount:100*M }, { person:'wife', kind:'저축', category:'주담대 상환', amount:50*M },
          { person:'wife', kind:'소비', category:'재산세', amount:30*M }, { person:'husband', kind:'저축', category:'IRP 납입', amount:20*M }],
      2: [{ person:'husband', kind:'저축', category:'적금', amount:100*M }, { person:'husband', kind:'저축', category:'카드 돌려막기', amount:999*M },
          { person:'wife', kind:'소비', category:'어린이집', amount:40*M }],
    } },
    ledgers: { 2026: {
      1: { husband: { baseline:{ '적금':0, 'IRP 납입':0 }, accounts:{ '적금':'a2', 'IRP 납입':'a3' } }, wife: { baseline:{ '주담대 상환':0 }, accounts:{ '주담대 상환':'l1' } } },
      2: { husband: { baseline:{ '적금':0 }, accounts:{} }, wife: { baseline:{}, accounts:{} } },
    } },
  };
}
const mapping = { accounts: { a2: { role:'fin', owner:'wife' } }, categories: { '카드 돌려막기':'excludeSaving' }, bigTx: {} };

test('이름으로 계좌·카테고리 역할을 추정하고, 저장된 매핑이 우선한다', () => {
  const m = A.withGuesses(sample(), mapping);
  assert.deepEqual([m.accounts.a1.role, m.accounts.a1.guessed], ['fin', true]);
  assert.deepEqual([m.accounts.a2.owner, m.accounts.a2.guessed], ['wife', false]);
  assert.equal(m.accounts.a3.role, 'pension');
  assert.equal(m.accounts.l1.role, 'mortgage');
  assert.equal(m.categories['재산세'].role, 'holdTax');
  assert.equal(m.categories['어린이집'].role, 'child');
  assert.equal(m.categories['카드 돌려막기'].role, 'excludeSaving');
});

test('잔액은 그날까지의 마지막 기록, 등록 전이면 0, 기록이 없으면 지금 잔액', () => {
  const d = sample();
  assert.deepEqual(A.balanceAt('asset', 'a1', '2025-12-31', d), { v:1000*M, asOf:'2025-03-01' });
  assert.deepEqual(A.balanceAt('asset', 'a1', '2024-12-31', d), { v:0, asOf:'2025-03-01' });
  assert.deepEqual(A.balanceAt('asset', 'a3', '2026-01-01', d), { v:500*M, asOf:null });
});

test('저축(가): 부채 통장으로 간 저축은 원금 상환으로, 제외 카테고리는 빼고, 퇴직연금은 따로 표시', () => {
  const r = A.savingsOfYear(sample(), A.withGuesses(sample(), mapping), 2026);
  near(r.total, 220, '저축 합계');     // 적금 100+100, IRP 20
  near(r.toFin, 100, '금융자산으로'); // 1월 적금 → a2
  near(r.unlinked, 100, '통장 미지정'); // 2월 적금
  near(r.toPension, 20, '퇴직연금으로');
  near(r.principal, 50, '원금 상환');
  near(r.excluded, 999, '제외');
  assert.equal(r.months, 2);
  near(r.byMonth[0], 120, '1월');
});

test('수익률 = (연말 − 연초 − 순입금) ÷ (연초 + 순입금/2), 물가를 빼 실질로', () => {
  const d = sample();
  const out = A.compute(d, mapping, { today:'2026-12-31', infl:2 });
  const y = out.years[2026];
  near(y.finStart.v, 3000, '연초');           // a1 1000 + a2 2000
  near(y.finEnd.v, 4800, '연말');             // a1 1500 + a2 3300
  near(y.ret.netIn, 200, '순입금');           // 금융자산 100 + 미지정 100
  near(y.ret.nominal, (4800 - 3000 - 200) / (3000 + 100), '명목');
  near(y.ret.real, (1 + y.ret.nominal) / 1.02 - 1, '실질');
  near(y.principalHist, 1000, '부채 잔액 감소');
  near(y.holdTax.total, 30, '보유세');
  near(y.child.total, 40, '육아');
  near(y.finByOwner.wife, 3300, '아내 명의');
  near(y.loans.mortgage.v, 9000, '주담대');
});

test('큰 거래 후보는 1,000만원 이상 변동, 연결하면 순입금에 들어가 수익률에서 빠진다', () => {
  const d = sample();
  const big = A.compute(d, mapping, { today:'2026-12-31', infl:0 }).bigTx;
  assert.deepEqual(big.map(b => b.key), ['liability:l1:0', 'asset:a1:0', 'asset:a2:0', 'asset:a2:1', 'liability:l1:1']);
  const linked = A.compute(d, Object.assign({}, mapping, { bigTx: { 'asset:a2:1': '기존 집 매도' } }), { today:'2026-12-31', infl:0 }).years[2026];
  near(linked.ret.netIn, 200 + 1300, '연결 후 순입금');
  assert.equal(linked.ret.unlinkedBig, 0);
});

test('새로 등록한 계좌의 첫 잔액은 순입금으로 보고 수익에서 뺀다', () => {
  const y = A.compute(sample(), mapping, { today:'2026-12-31', infl:0 }).years[2025];
  near(y.finStart.v, 0, '2025 연초');      // 두 계좌 모두 2025년에 등록
  near(y.finEnd.v, 3000, '2025 연말');
  near(y.ret.opening, 3000, '신규 등록 잔액');
  near(y.ret.nominal, 0, '수익률');
  assert.equal(y.ret.unlinkedBig, 0);
});

test('기준일에서 두 달 넘게 떨어진 기록이면 오래된 기록으로 표시', () => {
  const y = A.compute(sample(), mapping, { today:'2026-12-31', infl:0 }).years[2026];
  assert.equal(y.finStart.stale, true);   // a1 의 마지막 기록이 2025-03-01
  assert.equal(y.finEnd.stale, true);     // a2 의 마지막 기록이 2026-06-30
});

// ---- 계획 대비 실적 ----
function fakePlan(over){
  const p = Object.assign({ allot:10000, appraisal:4000, moveInYear:2033, midPayYear:2032, oldSaleYear:2028, unsecDebt:3000, relocLoan:1500,
    stock:1000, stockYear:2030, cashReal:0.5, rAcc:3, rRet:3 }, over);
  const F = Array(72).fill(0); F[0] = 3000; F[1] = -500;            // 2027년 말 계획 현금이 마이너스
  return { p, R:2055, out:{ F, mort:Array(72).fill(0), sv:{ 2026:{ total:1200 }, 2027:{ total:2400 } }, tx:{}, cev:[{ y:2027, t:'기존 집 매도 (예시)', v:5000 }] } };
}
function fakeAct(){
  const loan = v => ({ v });
  const row = (y, partial, months, saving, fin, credit) => ({ y, partial, frac: partial ? 0.5 : 1, expMonths: months, saving:{ total:saving },
    finEnd:{ v:fin, stale:false }, loans:{ mortgage:loan(0), credit:loan(credit), reloc:loan(1500), midLoan:loan(0), otherLoan:loan(3000) },
    ret:{ real:0.01, nominal:0.03, unlinkedBig:0 }, holdTax:{ total:0 }, hi:{ total:0 }, finByOwner:{ wife:700, joint:200 }, stock:{ v:1100 } });
  return { years:{ 2026: row(2026, false, 12, 1000, 3100, 0), 2027: row(2027, true, 6, 900, 400, 1000) },
    bigTx:[{ link:'기존 집 매도 (예시)', delta:4800, y:2027 }, { link:'계획에 없는 일', delta:2000, y:2027 }] };
}
test('저축은 진행 중인 해에 지출내역이 있는 달까지 월 비례로, 80% 미만이면 뒤처짐', () => {
  const c = A.compare(fakePlan(), fakePlan(), fakeAct(), { 2027: 600 });
  const r26 = c.rows.find(r => r.y === 2026), r27 = c.rows.find(r => r.y === 2027);
  near(r26.saving.rate, 1000 / 1200, '2026 달성률');
  near(r27.saving.plan, 2400 * 6 / 12, '2027 월 비례 계획');
  near(r27.saving.rate, 900 / 1200, '2027 달성률');
  assert.equal(r27.saving.behind, true);
});
test('계획 현금이 마이너스인 해는 실제 금융자산에서 신용대출·마이너스통장을 뺀 순액과 비교', () => {
  const r27 = A.compare(fakePlan(), fakePlan(), fakeAct(), {}).rows.find(r => r.y === 2027);
  near(r27.fin.plan, 3000 + (-500 - 3000) * 0.5, '보간한 계획');   // 진행 중인 해: 연초~연말 직선 보간
  assert.equal(r27.fin.net, false);                                  // 보간값 1250 은 아직 플러스
  const p = fakePlan(); p.out.F[1] = -5000;
  const r = A.compare(p, p, fakeAct(), {}).rows.find(r => r.y === 2027);
  assert.equal(r.fin.net, true);
  near(r.fin.act, 400 - 1000, '순액');
});
test('이주비·중도금 대출·기존 무담보 부채는 입주·매도 시점 기준 계획값과 비교', () => {
  const c = A.compare(fakePlan(), fakePlan(), fakeAct(), {});
  const r26 = c.rows.find(r => r.y === 2026), r27 = c.rows.find(r => r.y === 2027);
  near(r26.loans.reloc.plan, 1500, '입주 전 이주비');
  near(r26.loans.midLoan.plan, 0, '중도금 대출 전');
  near(r26.loans.unsec.plan, 3000, '매도 전 무담보 부채');
  const late = A.compare(fakePlan({ oldSaleYear:2027, midPayYear:2027 }), fakePlan(), fakeAct(), {}).rows.find(r => r.y === 2027);
  near(late.loans.unsec.plan, 0, '매도한 해 말');
  near(late.loans.midLoan.plan, (10000 - 4000) * 0.4, '중도금 40%');
  near(r27.stock.plan, 1000, '우리사주 매도 전');
  near(r27.wife.act, 700, '아내 명의만');
});
test('큰 현금 흐름은 계획 이벤트별로 연결한 거래를 모으고, 계획에 없는 연결은 따로', () => {
  const c = A.compare(fakePlan(), fakePlan(), fakeAct(), {});
  assert.deepEqual([c.flows[0].plan, c.flows[0].act, c.flows[0].actYears], [5000, 4800, [2027]]);
  assert.equal(c.extra.length, 1);
});
test('수익률 가정: B안이면 입주 다음 해~이사 연도는 매수 자금 수익률(rMove)', () => {
  const ass = over => A.compare(fakePlan(over), fakePlan(), fakeAct(), {}).rows.find(r => r.y === 2027).ret.assume;
  near(ass({ moveInYear:2026, moveMode:'B', move2Year:2027, rMove:1 }), 0.01, 'B안 이사 연도');
  near(ass({ moveInYear:2026, moveMode:'none', move2Year:2027, rMove:1 }), 0.03, '이사 안 함 → 적립기');
  near(ass({ moveInYear:2026, moveMode:'B', move2Year:2026, rMove:1 }), 0.03, '이사 뒤 → 적립기');
});
