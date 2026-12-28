// Run: node --experimental-strip-types src/lib/challenge.test.mjs   (from mobile/)
import assert from 'node:assert/strict';
import {
  CHALLENGE_TARGET, buildSchedule, planProjection, createChallenge, confirmDay, addManualDeposit,
  updateDeposit, removeDeposit, pauseChallenge, resumeChallenge, buildInsights, addDays, defaultStartDate,
} from './challenge.ts';

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok -', name); };
const mk = (start = '2027-01-01', daily = 100, days = 120) =>
  createChallenge({ id: 'c1', startDate: start, planDaily: daily, planDays: days, today: '2026-12-28' }).challenge;

// Deposit ₹100 on each of days 1..n, as if the user confirmed every day.
function saveDaily(ch, n, amount = 100) {
  let c = ch;
  for (let d = 1; d <= n; d++) {
    const today = addDays(c.startDate, d - 1);
    const r = confirmDay(c, { id: 'd' + d, day: d, amount, today });
    assert.ok(r.ok, r.error);
    c = r.challenge;
  }
  return c;
}

t('target is 66,795', () => assert.equal(CHALLENGE_TARGET, 66795));

t('smart plan table matches the spec', () => {
  const p = planProjection('2027-01-01', 100, 120);
  const row = (l) => p.months.find((m) => m.label === l);
  assert.deepEqual([row('Jan').actual, row('Jan').required, row('Jan').extra], [3100, 496, 2604]);
  assert.deepEqual([row('Feb').actual, row('Feb').required, row('Feb').extra], [2800, 1274, 1526]);
  assert.deepEqual([row('Mar').actual, row('Mar').required, row('Mar').extra], [3100, 2325, 775]);
  assert.deepEqual([row('Apr').actual, row('Apr').required, row('Apr').extra], [3000, 3165, -165]);
  assert.equal(p.totalActual, 12000);
  assert.equal(p.totalRequired, 7260);
  assert.equal(p.surplus, 4740);
  assert.deepEqual(p.windows, [{ label: 'November', target: 9585 }, { label: 'December', target: 10850 }]);
  assert.equal(p.windowTarget, 20435);
  assert.equal(p.windowRemaining, 15695);
});

t('after 120 days of ₹100: fund 4,740 pre-funds Nov/Dec earliest first, no double count', () => {
  const ch = saveDaily(mk(), 120);
  const s = buildSchedule(ch, '2027-04-30');
  assert.equal(s.deposited, 12000);
  assert.equal(s.currentDay, 120);
  assert.equal(s.completedDays, 120);
  assert.equal(s.fund, 4740);
  // days 305..319 cost 4680, then 60 left towards day 320
  assert.equal(s.prefundedDays, 15);
  assert.equal(s.rows[304].status, 'prefunded');
  assert.equal(s.rows[318].status, 'prefunded');
  assert.equal(s.rows[319].status, 'pending');
  assert.equal(s.rows[319].partial, 60);
  assert.equal(s.rows[320].partial, 0);
  assert.equal(s.fundAllocated, 4740);
  assert.equal(s.fundUnallocated, 0);
  assert.equal(s.windowTarget, 20435);
  assert.equal(s.windowFunded, 4740);
  assert.equal(s.windowRemaining, 15695);
  assert.equal(s.remaining, 66795 - 12000);
  assert.equal(s.aheadBy, 12000 - 7260);
  // money is never counted twice: funded amounts never exceed the pot
  const counted = s.rows.reduce((a, r) => a + (r.status === 'pending' ? r.partial : r.required), 0);
  assert.equal(counted, 12000);
  const nov = s.windows.find((w) => w.label === 'November');
  assert.equal(nov.target, 9585); assert.equal(nov.funded, 4740);
  assert.equal(s.windows.find((w) => w.label === 'December').funded, 0);
});

t('monthly rows give the spec numbers', () => {
  const s = buildSchedule(saveDaily(mk(), 120), '2027-04-30');
  const m = (l) => s.months.find((x) => x.label === l);
  assert.equal(m('Jan').actual, 3100); assert.equal(m('Jan').extra, 2604);
  assert.equal(m('Feb').extra, 1526);
  assert.equal(m('Mar').extra, 775);
  assert.equal(m('Apr').actual, 3000); assert.equal(m('Apr').extra, -165);
  assert.equal(m('May').started, false);
});

t('normal challenge: depositing exactly what each day needs leaves no fund', () => {
  let ch = mk();
  for (let d = 1; d <= 30; d++) {
    ch = confirmDay(ch, { id: 'x' + d, day: d, amount: d, today: addDays(ch.startDate, d - 1) }).challenge;
  }
  const s = buildSchedule(ch, '2027-01-30');
  assert.equal(s.completedDays, 30); assert.equal(s.fund, 0);
  assert.equal(s.prefundedDays, 0); assert.equal(s.aheadBy, 0); assert.equal(s.overdueDays, 0);
});

t('missing days: pending and overdue, nothing marked complete without money', () => {
  const ch = mk();
  const s = buildSchedule(ch, '2027-01-10');
  assert.equal(s.currentDay, 10); assert.equal(s.completedDays, 0);
  assert.equal(s.pendingDays, 365); assert.equal(s.overdueDays, 9);
  assert.equal(s.aheadBy, -55);
});

t('part payment shows as partial, later days stay pending (in order)', () => {
  let ch = mk();
  ch = confirmDay(ch, { id: 'a', day: 1, amount: 4, today: '2027-01-01' }).challenge;
  const s = buildSchedule(ch, '2027-01-04');
  assert.equal(s.rows[0].status, 'completed'); // 1
  assert.equal(s.rows[1].status, 'completed'); // 2 (4 - 1 = 3 >= 2)
  assert.equal(s.rows[2].status, 'pending'); assert.equal(s.rows[2].partial, 1);
  assert.equal(s.rows[3].status, 'pending'); assert.equal(s.rows[3].partial, 0);
});

t('fund shrinks automatically when started days need it (recalculation)', () => {
  let ch = saveDaily(mk(), 10); // 1000 saved, needs 55 by day 10 -> fund 945
  let s = buildSchedule(ch, '2027-01-10');
  assert.equal(s.fund, 945);
  s = buildSchedule(ch, '2027-01-20'); // 10 more days, no deposits: needs 210 total -> fund 790
  assert.equal(s.fund, 1000 - 210);
});

t('surplus larger than Nov+Dec carries to the earliest remaining future days', () => {
  let ch = mk();
  ch = addManualDeposit(ch, { id: 'big', amount: 40000, date: '2027-01-01', today: '2027-01-01' }).challenge;
  const s = buildSchedule(ch, '2027-01-01');
  assert.equal(s.fund, 40000 - 1);
  assert.equal(s.windowRemaining, 0);
  assert.equal(s.rows[1].status, 'prefunded'); // day 2 picks up the overflow
  const counted = s.rows.reduce((a, r) => a + (r.status === 'pending' ? r.partial : r.required), 0);
  assert.equal(counted, 40000);
});

t('duplicate and invalid deposits are blocked', () => {
  let ch = mk();
  const a = confirmDay(ch, { id: '1', day: 1, amount: 100, today: '2027-01-01' });
  assert.ok(a.ok); ch = a.challenge;
  const again = confirmDay(ch, { id: '2', day: 1, amount: 100, today: '2027-01-01' });
  assert.equal(again.ok, false); assert.equal(again.duplicate, true);
  assert.equal(addManualDeposit(ch, { id: '3', amount: 100, date: '2027-01-01', today: '2027-01-01' }).duplicate, true);
  assert.ok(addManualDeposit(ch, { id: '3', amount: 100, date: '2027-01-01', today: '2027-01-01', allowDuplicate: true }).ok);
  assert.equal(confirmDay(ch, { id: '4', day: 5, amount: 5, today: '2027-01-01' }).ok, false); // not started
  assert.equal(addManualDeposit(ch, { id: '5', amount: 5, date: '2027-01-09', today: '2027-01-01' }).ok, false); // future
  assert.equal(addManualDeposit(ch, { id: '6', amount: 5, date: '2026-12-31', today: '2027-01-01' }).ok, false); // before start
  assert.equal(addManualDeposit(ch, { id: '7', amount: 0, date: '2027-01-01', today: '2027-01-01' }).ok, false);
  assert.equal(addManualDeposit(ch, { id: '8', amount: 99999, date: '2027-01-01', today: '2027-01-01' }).ok, false); // over goal
});

t('edit and remove deposits recalculate', () => {
  let ch = saveDaily(mk(), 3);
  ch = updateDeposit(ch, 'd1', { amount: 1 }, '2027-01-03').challenge;
  let s = buildSchedule(ch, '2027-01-03');
  assert.equal(s.deposited, 201);
  ch = removeDeposit(ch, 'd2');
  s = buildSchedule(ch, '2027-01-03');
  assert.equal(s.deposited, 101);
  assert.equal(s.completedDays, 3); // ₹101 covers days 1-3 (needs 6); the rest is fund
  assert.equal(s.fund, 95);
});

t('pause freezes the day; resume moves the calendar on', () => {
  let ch = saveDaily(mk(), 10);
  ch = pauseChallenge(ch, '2027-01-10');
  assert.equal(confirmDay(ch, { id: 'p', day: 10, amount: 10, today: '2027-01-12' }).ok, false);
  const s = buildSchedule(ch, '2027-01-25');
  assert.equal(s.currentDay, 10); // frozen
  ch = resumeChallenge(ch, '2027-01-25');
  assert.equal(ch.status, 'active');
  assert.equal(ch.startDate, '2027-01-16');
  assert.equal(buildSchedule(ch, '2027-01-25').currentDay, 10);
  assert.equal(buildSchedule(ch, '2027-01-25').deposited, 1000); // savings untouched
});

t('before the start date nothing is due', () => {
  const s = buildSchedule(mk(), '2026-12-28');
  assert.equal(s.notStarted, true); assert.equal(s.currentDay, 0); assert.equal(s.overdueDays, 0);
});

t('insights read correctly', () => {
  const ch = saveDaily(mk(), 5);
  const s = buildSchedule(ch, '2027-01-05');
  const text = buildInsights(ch, s).join(' | ');
  assert.match(text, /You saved ₹100 today\. Your challenge requires only ₹5\./);
  assert.match(text, /extra in January/);
  assert.match(text, /ahead of your savings schedule/);
  assert.match(text, /You need to save ₹66,295 more/);
});

t('default start is the next 1 January', () => {
  assert.equal(defaultStartDate('2026-12-28'), '2027-01-01');
  assert.equal(defaultStartDate('2027-01-01'), '2027-01-01');
});

t('full year of exact deposits reaches 66,795 with everything completed', () => {
  let ch = mk(); const ids = [];
  for (let d = 1; d <= 365; d++) ch = confirmDay(ch, { id: 'f' + d, day: d, amount: d, today: addDays(ch.startDate, d - 1) }).challenge;
  const s = buildSchedule(ch, '2027-12-31');
  assert.equal(s.deposited, 66795); assert.equal(s.remaining, 0);
  assert.equal(s.completedDays, 365); assert.equal(s.pendingDays, 0); assert.equal(s.fund, 0);
});

console.log(`\n${n} checks passed`);
