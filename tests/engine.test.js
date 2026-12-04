// 실행: node --test tests/
// 공개 테스트는 예시값으로, 회귀 테스트는 개인 픽스처(tests/fixtures/*.local.json, 커밋 안 됨)로 돈다.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const EN = require('../retire/engine.js'), SC = require('../retire/schema.js');
const { loadOriginal, row } = require('./original.js');
const FIX = path.join(__dirname, 'fixtures', 'regression.local.json');
const fixture = fs.existsSync(FIX) ? JSON.parse(fs.readFileSync(FIX, 'utf8')) : null;
// 개인 기본값에 없는 새 변수(예: rMove)는 화면(ui.js)처럼 스키마 기본값으로 채운다
const rawBase = fixture && fixture.base;
if (fixture) fixture.base = SC.normalize(fixture.base, SC.DEFAULTS);
const orig = fixture && fixture.originalPath ? loadOriginal(path.resolve(__dirname, '..', fixture.originalPath)) : null;
const presetOver = (pr, controls) => { const o = {}; for (const k in pr.p) { const c = controls.flatMap(g => g.items).find(x => x.id === k); o[k] = c && c.scale ? pr.p[k] * c.scale : pr.p[k]; } return o; };

test('예시값으로 엔진이 돌고 시나리오 버튼마다 숫자가 나온다', () => {
  for (const pr of SC.PRESETS) {
    const S = EN.simulate(Object.assign({}, SC.DEFAULTS, presetOver(pr, SC.CONTROLS)));
    assert.equal(S.out.F.length, 72, pr.n);
    assert.ok(S.out.F.every(Number.isFinite), pr.n);
    assert.ok(Number.isFinite(S.atRetire), pr.n);
  }
  const r = EN.requiredReturn(SC.DEFAULTS);
  assert.ok(r === null || Number.isFinite(r));
});

test('옛 설정 파일의 키 이름을 바꾸고 빠진 키를 채운다', () => {
  const p = SC.normalize({ pcPrice: 12345, goalMonthly: 900 });
  assert.equal(p.oldPrice, 12345);
  assert.equal(p.goalMonthly, 900);
  assert.equal(p.birthYear, SC.DEFAULTS.birthYear);
  assert.ok(!('pcPrice' in p));
});

test('회귀: 인수인계서 5절 기준값 5개 시나리오 (소수 셋째 자리)', { skip: !fixture && '개인 픽스처 없음' }, () => {
  for (const c of fixture.cases) {
    assert.deepEqual(row(EN.simulate(SC.normalize(c.over, fixture.base))), c.expect, c.name);
    assert.deepEqual(row(EN.simulate(SC.normalize(c.over, fixture.base), null, { years:{}, done:[] })), c.expect, c.name + ' (빈 actuals)');
  }
});

test('기준 계획에 없는 새 변수는 추가되기 전과 같은 계산이 되는 값(legacy)으로 채운다', () => {
  const frozen = { moveMode:'B', rAcc:4.2 };
  assert.equal(SC.normalizeFrozen(frozen).rMove, 4.2);                       // rMove → 그 계획의 rAcc
  assert.equal(SC.normalizeFrozen({ rMove:1.5, rAcc:4.2 }).rMove, 1.5);      // 고정 때 있던 값은 그대로
  assert.equal(SC.normalize(frozen).rMove, SC.DEFAULTS.rMove);               // 일반 시나리오·설정 파일은 스키마 기본값
  const p = SC.normalizeFrozen(frozen), q = Object.assign({}, p, { rMove: SC.DEFAULTS.rMove });
  assert.notDeepEqual(EN.simulate(q).out.F, EN.simulate(p).out.F);           // 채우는 값이 실제로 결과를 가른다
});

test('회귀: rMove 가 없는 기준 계획은 rMove 추가 전 결과 그대로', { skip: !fixture && '개인 픽스처 없음' }, () => {
  for (const c of fixture.cases)
    assert.deepEqual(row(EN.simulate(SC.normalizeFrozen(c.over, rawBase))), c.frozenExpect || c.expect, c.name);
});

test('회귀: 원본 시뮬레이터와 연도별 결과가 완전히 같다', { skip: !(fixture && orig) && '원본·개인 픽스처 없음' }, () => {
  const cases = fixture.cases.map(c => c.over).concat(
    orig.PRESETS.map(pr => presetOver(pr, orig.CONTROLS)),
    [{ moveMode: 'B', saveBoostOn: true }, { retMethod: 'lump', hsMode: 'swap' }, { jointOn: true, carryOver: true, moveMode: 'B', giftYear: 2034 },
     { pcSaleYear: 2030, jointOn: true, husDebtMode: 'gift' }, { hpOn: true, hsMode: 'keep', dcYear: 0 }]);
  const series = ['F', 'RA', 'house', 'mort', 'hdebt', 'need', 'pen', 'wd', 'short', 'div', 'prin', 'irp', 'hinc', 'hiA', 'ptA'];
  for (const over of cases) {
    const a0 = orig.simulate(Object.assign({}, orig.DEFAULTS, over)), a = Object.assign({}, a0, structuredClone({ out: a0.out, settle: a0.settle })), b = EN.simulate(SC.normalize(over, fixture.base));
    const tag = JSON.stringify(over);
    for (const k of series) assert.deepEqual(b.out[k], a.out[k], tag + ' ' + k);
    assert.deepEqual(b.out.events.map(e => [e.y, e.k]), a.out.events.map(e => [e.y, e.k]), tag + ' events');
    assert.deepEqual(b.out.cev.map(e => [e.y, e.v]), a.out.cev.map(e => [e.y, e.v]), tag + ' cev');
    assert.deepEqual(b.out.sv, a.out.sv, tag + ' sv');
    assert.deepEqual(b.out.tx, a.out.tx, tag + ' tx');
    for (const k of ['atRetire', 'atGoal', 'atEnd', 'nwEnd', 'depleteAge', 'buyShort', 'taxPaid', 'hsTax', 'boost', 'retTaxPaid', 'giftTotal'])
      assert.equal(b[k], a[k], tag + ' ' + k);
    assert.deepEqual(b.settle, a.settle, tag + ' settle');
    const pa = Object.assign({}, orig.DEFAULTS, over), pb = SC.normalize(over, fixture.base);
    assert.equal(EN.requiredReturn(pb), orig.requiredReturn(pa), tag + ' requiredReturn');
    assert.equal(EN.reqSaveForMove(pb), orig.reqSaveForMove(pa), tag + ' reqSaveForMove');
    const { path: wpath, ...wf } = EN.wifeFund(pb);
    assert.deepEqual(wf, structuredClone(orig.wifeFund(pa)), tag + ' wifeFund');
    assert.ok(Object.values(wpath).every(Number.isFinite), tag + ' wifeFund 경로');
    assert.equal(EN.autoShare(pb), orig.autoShare(pa), tag + ' autoShare');
  }
});
