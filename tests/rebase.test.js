// 다시 계산하기(리베이스) — 예시값으로만 시험한다
const test = require('node:test'), assert = require('node:assert/strict');
const EN = require('../retire/engine.js'), SC = require('../retire/schema.js');
const presetOver = pr => { const o = {}; for (const k in pr.p) { const c = SC.CONTROLS.flatMap(g => g.items).find(x => x.id === k); o[k] = c && c.scale ? pr.p[k] * c.scale : pr.p[k]; } return o; };
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} ≠ ${b}`);
const base = Object.assign({}, SC.DEFAULTS);

test('actuals 가 없거나 비어 있으면 결과가 기존과 완전히 같다', () => {
  for (const over of SC.PRESETS.map(presetOver).concat([{ moveMode:'B', saveBoostOn:true }])) {
    const p = Object.assign({}, base, over), a = EN.simulate(p);
    for (const act of [undefined, null, {}, { years:{}, done:[] }]) {
      const b = EN.simulate(p, null, act);
      for (const k of ['F','RA','house','mort','hdebt','wd','short','hiA','ptA']) assert.deepEqual(b.out[k], a.out[k], k);
      assert.deepEqual(b.out.sv, a.out.sv); assert.deepEqual(b.out.tx, a.out.tx);
      for (const k of ['atRetire','atEnd','nwEnd','depleteAge','buyShort','taxPaid','hsTax','boost']) assert.equal(b[k], a[k], k);
    }
    assert.equal(EN.requiredReturn(p, { years:{}, done:[] }), EN.requiredReturn(p));
    assert.equal(EN.reqSaveForMove(p, { years:{}, done:[] }), EN.reqSaveForMove(p));
  }
});

test('끝난 해의 연말 값에서 다시 출발한다 (2026년 연말 = 시작값)', () => {
  const S = EN.simulate(base, null, { years:{ 2026:{ F:12345 } } });
  assert.equal(S.out.F[0], 12345);
  const S0 = EN.simulate(Object.assign({}, base, { liquid0:12345 }));
  assert.deepEqual(S.out.F, S0.out.F);       // 시작 금융자산을 바꾼 것과 같다
});

test('기존 집을 계획보다 1년 일찍 팔았으면 계획 연도에 다시 더하지 않는다', () => {
  const p = Object.assign({}, base, { oldSaleYear:2028 });
  const i = 2028 - 2026;
  // 2027년에 이미 팔고 무담보 부채도 갚아 그 돈이 금융자산에 들어 있는 상태
  const years = { 2027:{ F:20000, unsec:0 } };
  const notDone = EN.simulate(p, null, { years, done:[] });
  const done = EN.simulate(p, null, { years, done:['oldSale','depOut'] });
  near(notDone.out.F[i] - done.out.F[i], (p.oldPrice - p.oldJeonse - p.oldSaleCost) - p.rentDeposit, '2028년 중복분');
  assert.ok(!done.out.cev.some(e => e.k === 'oldSale' || e.k === 'depOut'));
  assert.ok(done.out.cev.some(e => e.k === 'depIn'));   // 보증금은 입주 때 그대로 돌려받는다
});

test('이미 판 우리사주·낸 계약금도 다시 반영하지 않는다', () => {
  const p = Object.assign({}, base);
  const a = EN.simulate(p, null, { years:{ 2026:{ F:5000 } } }), b = EN.simulate(p, null, { years:{ 2026:{ F:5000 } }, done:['stock','contract'] });
  const burden = p.allot - p.appraisal, j = p.stockYear - 2026;
  assert.ok(p.contractYear < p.stockYear);
  near(b.out.F[j] - a.out.F[j], -p.stock + burden * 0.15 * Math.pow(1 + ((1 + p.cashReal/100)*(1 + p.infl/100) - 1), p.stockYear - p.contractYear), '우리사주·계약금');
});

test('퇴직연금은 DC 전환 뒤에만 실적으로 바꾸고, 주담대는 입주 뒤, 무담보 부채는 매도 전에만 바꾼다', () => {
  const p = Object.assign({}, base);
  const before = EN.simulate(p, null, { years:{ [p.dcYear-1]:{ RA:99999 } } }), plan = EN.simulate(p);
  assert.deepEqual(before.out.RA, plan.out.RA);                         // DB 기간 값은 무시
  const after = EN.simulate(p, null, { years:{ [p.dcYear+1]:{ RA:4321 } } });
  near(after.out.RA[p.dcYear+1-2026], 4321, 'DC 전환 뒤 RA');
  const m = EN.simulate(p, null, { years:{ [p.moveInYear+2]:{ mort:1000 } } });
  near(m.out.mort[p.moveInYear+2-2026], 1000, '입주 뒤 주담대');
  const pre = EN.simulate(p, null, { years:{ [p.moveInYear-1]:{ mort:1000 } } });
  assert.deepEqual(pre.out.mort, plan.out.mort);                        // 입주 전에는 무시
  const u = EN.simulate(p, null, { years:{ 2026:{ unsec:0 } } });
  assert.ok(u.out.F[p.oldSaleYear-2026] > plan.out.F[p.oldSaleYear-2026]); // 이자도 덜 내고 매도 때 갚을 것도 없음
});

test('rebaseInput: 가장 최근에 끝난 해의 연말 실적과 그때까지 일어난 연결 이벤트로 입력을 만든다', () => {
  const A = require('../retire/actuals.js');
  const plan = EN.simulate(base);
  const roles = { a:{role:'fin'}, b:{role:'pension'}, c:{role:'credit'}, d:{role:'stock'}, e:{role:'reloc'} };
  const v = x => ({ v:x, stale:false });
  const act = { mapping:{ accounts:roles }, years:{ 2026:{ finEnd:v(5000), pension:v(300), stock:v(1200), loans:{ credit:v(200), mortgage:v(0), reloc:v(base.relocLoan+500), otherLoan:v(0) } } },
    bigTx:[{ link:'우리사주 매도', date:'2026-11-01' }, { link:'조합원 계약금 (15%)', date:'2027-02-01' }] };
  assert.equal(A.rebaseInput(plan, act, '2026-12-04').ok, false);          // 2026년이 아직 안 끝남
  const r = A.rebaseInput(plan, act, '2027-01-10');
  assert.equal(r.Y, 2026);
  assert.deepEqual(r.actuals.years[2026], { F:4800, RA:300 });              // 신용대출 뺀 순액
  assert.deepEqual(r.actuals.done, ['stock']);                               // 2027년 거래는 아직 반영 안 함
  assert.deepEqual(r.overrides, {});                                         // 이미 판 우리사주는 시작값으로 안 씀
  assert.ok(r.notes.some(n => n.includes('이주비')));
});

test('계획 종료 나이 뒤에 바닥나는 것은 고갈로 세지 않는다', () => {
  // 예시 출생 연도면 시뮬레이션 마지막 해(2097)가 100세를 넘는다. 100세엔 남고 그 뒤에 바닥나는 경우
  const p = Object.assign({}, base, { saveAfter:6350, legacyGoal:0, endAge:100 });
  assert.ok(2097 - p.birthYear > p.endAge);
  const S = EN.simulate(p);
  assert.ok(S.out.short.slice(p.birthYear + p.endAge + 1 - 2026).some(v => v > 1), '100세 뒤에는 부족분이 있음');
  assert.equal(S.depleteAge, null);
  assert.ok(S.atGoal >= p.legacyGoal && S.atGoal > 0);
  // 계획 종료 나이 안에서 바닥나면 그대로 고갈
  const T = EN.simulate(Object.assign({}, p, { saveAfter:3000 }));
  assert.ok(T.depleteAge !== null && T.depleteAge <= p.endAge);
});
