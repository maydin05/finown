import assert from 'node:assert/strict';
import test from 'node:test';
import { sourceItems, sourceIssue, cashFlow } from '../src/domain/finance.js';
import { debtPlan, preservesRecordedDebtPayments } from '../src/domain/plans.js';
import { balanceBasis } from '../src/domain/availableBalance.js';
import { installmentScheduleDraft, installmentScheduleInput } from '../src/domain/sourceForm.js';
import { sharedMainView } from '../server/family/main-view.mjs';
import { sharedHistory } from '../server/family/history.mjs';

const original = { id: 501, title: 'Örnek borç', type: 'recurring', isDebt: true, amount: 16530,
    startDate: '2026-11-06', endDate: '2028-01-06', dayOfMonth: 6 };
const installmentSchedule = {
    from: '2026-12-01',
    rows: Array.from({ length: 6 }, (_, i) => ({
        date: `2027-${String(i + 7).padStart(2, '0')}-06`, cents: i === 5 ? 1428585 : 1428583,
    })),
};
const source = { ...original, installmentSchedule };
const tracker = { 'expense:501:2026:11': true };
const data = { expenseSources: [source], statusTracker: tracker };

test('the same debt retains November history and has exactly six future installments', () => {
    const plan = debtPlan(source, data);
    assert.equal(plan.error, undefined);
    assert.equal(plan.remaining, 85715);
    assert.deepEqual(plan.rows.map(({ id, dueDate, amount, isPaid }) => [id, dueDate, amount, isPaid]), [
        [501, '2026-11-06', 16530, true],
        ...installmentSchedule.rows.map(({ date, cents }) => [501, date, cents / 100, false]),
    ]);
    for (let month = 11; month <= 17; month++)
        assert.deepEqual(sourceItems([source], tracker, new Date(2026, month, 1), 'expense'), []);
    assert.deepEqual(sourceItems([source], tracker, new Date(2028, 0, 1), 'expense'), []);
    assert.equal(cashFlow(data, new Date(2027, 11, 1)).rows[0].amount, 14285.85);
    const paid = debtPlan(source, { ...data, statusTracker: { ...tracker, 'expense:501:2027:7': true } });
    assert.equal(paid.remaining, 71429.17);
});

test('paid history is protected and custom rows can extend beyond the old end date', () => {
    assert.equal(preservesRecordedDebtPayments(original, source, data), true);
    assert.equal(preservesRecordedDebtPayments(original, { ...source, amount: 1 }, data), false);
    assert.equal(preservesRecordedDebtPayments(original, {
        ...source, installmentSchedule: { ...installmentSchedule, from: '2026-11-01' },
    }, data), false);
    const shortened = { ...source, endDate: '2026-11-06' };
    assert.equal(debtPlan(shortened, data).remaining, 85715);
    assert.equal(debtPlan(original, data).remaining, 231420);
});

test('date, amount and single installment per month are validated', () => {
    const invalidRows = [
        [{ date: '2026-11-30', cents: 1 }],
        [{ date: '2027-02-29', cents: 1 }],
        [{ date: '2027-07-06', cents: 1.5 }],
        [{ date: '2027-07-06', cents: 50 }, { date: '2027-07-07', cents: 50 }],
    ];
    for (const rows of invalidRows)
        assert.match(sourceIssue({ ...source, installmentSchedule: { from: '2026-12-01', rows } }, 'expense'), /Özel takvim/);
    assert.deepEqual(installmentScheduleInput(installmentScheduleDraft(installmentSchedule)), installmentSchedule);
});

test('balance freshness tracks the schedule and selected shared expenses keep their installment data', () => {
    assert.notEqual(balanceBasis(data), balanceBasis({ ...data, expenseSources: [original] }));
    const reversed = { ...source, installmentSchedule: { ...installmentSchedule, rows: [...installmentSchedule.rows].reverse() } };
    assert.equal(balanceBasis(data), balanceBasis({ ...data, expenseSources: [reversed] }));
    assert.deepEqual(sharedMainView(data, ['expenseSources:501']).expenseSources[0].installmentSchedule, installmentSchedule);
    assert.deepEqual(sharedMainView(data, []).expenseSources, []);
    const history = sharedHistory({
        ...data, expenseSources: [{ ...source, endDate: '2026-11-06' }],
        statusTracker: { ...tracker, 'expense:501:2026:12': false },
    }, ['expenseSources:501'], '2026-12-05');
    assert.equal(history.rows.length, 7);
    assert.equal(history.rows[0].date, '2027-12-06');
    assert.equal(history.rows[0].details.find(detail => detail.label === 'Planlanan tutar').value, 14285.85);
});
