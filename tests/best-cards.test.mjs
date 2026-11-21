import test from 'node:test';
import assert from 'node:assert/strict';
import { cardSchedules } from '../src/domain/bestCards.js';

const card = (extra) => ({ type: 'card', ...extra });
// Yerel tarih: toISOString UTC'ye kaydırıp günü bir geri alıyor.
const iso = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

test('spending before the cutoff stays in this month, after it moves to the next statement', () => {
    const products = [
        card({ id: 1, name: 'Kesim sonrası', cutoffDay: 5, paymentDueDay: 15 }),
        card({ id: 2, name: 'Kesim öncesi', cutoffDay: 25, paymentDueDay: 5 }),
    ];
    const [first, second] = cardSchedules(products, new Date(2026, 10, 10));
    // 10 Kasım: 5'i geçti -> 5 Aralık kesimi, 15 Aralık ödemesi (en uzun vade).
    assert.equal(first.card.id, 1);
    assert.equal(first.isNextPeriod, true);
    assert.equal(iso(first.cutoff), '2026-12-05');
    assert.equal(iso(first.pay), '2026-12-15');
    assert.equal(first.daysToPayment, 35);
    // 25'i gelmedi -> 25 Kasım kesimi, ödeme günü kesimden küçük olduğu için 5 Aralık.
    assert.equal(second.card.id, 2);
    assert.equal(second.isNextPeriod, false);
    assert.equal(iso(second.cutoff), '2026-11-25');
    assert.equal(iso(second.pay), '2026-12-05');
    assert.equal(second.daysToPayment, 25);
});

test('month-end days are clamped to the last day of a short month', () => {
    const [only] = cardSchedules([card({ id: 3, name: 'Ay sonu', cutoffDay: 31, paymentDueDay: 10 })], new Date(2027, 0, 31));
    assert.equal(iso(only.cutoff), '2027-02-28');
    assert.equal(iso(only.pay), '2027-03-10');
});

test('virtual cards are left out; their spending belongs to the parent statement', () => {
    const products = [
        card({ id: 10, name: 'Ana kart', cutoffDay: 20, paymentDueDay: 30 }),
        card({ id: 11, name: 'Sanal kart', cardType: 'virtual', parentCardId: 10, cutoffDay: '', paymentDueDay: null }),
        card({ id: 12, name: 'Günü dolu sanal kart', cardType: 'virtual', parentCardId: 10, cutoffDay: 2, paymentDueDay: 12 }),
    ];
    const rows = cardSchedules(products, new Date(2026, 10, 10));
    assert.deepEqual(rows.map((row) => row.card.id), [10]);
});

test('a card without its own days but with a parent card follows that statement', () => {
    const products = [
        card({ id: 10, name: 'Ana kart', cutoffDay: 20, paymentDueDay: 30 }),
        card({ id: 11, name: 'Ek kart', parentCardId: 10, cutoffDay: '', paymentDueDay: null }),
    ];
    const extra = cardSchedules(products, new Date(2026, 10, 10)).find((row) => row.card.id === 11);
    assert.equal(extra.incomplete, false);
    assert.equal(extra.inheritedFrom.id, 10);
    assert.equal(iso(extra.cutoff), '2026-11-20');
    assert.equal(iso(extra.pay), '2026-11-30');
});

test('every physical card is listed; the ones without recorded days are flagged and sorted last', () => {
    const products = [
        card({ id: 21, name: 'Zaman kaydı yok' }),
        card({ id: 22, name: 'Bilgisi tam', cutoffDay: 8, paymentDueDay: 18 }),
        card({ id: 23, name: 'Ayarsız sanal', cardType: 'virtual', parentCardId: 21 }),
        { id: 24, type: 'loan', name: 'Kredi', cutoffDay: 3, paymentDueDay: 9 },
    ];
    const rows = cardSchedules(products, new Date(2026, 10, 10));
    assert.deepEqual(rows.map((row) => row.card.id), [22, 21]);
    assert.deepEqual(rows.map((row) => !!row.incomplete), [false, true]);
    assert.equal(rows[1].cutoff, undefined);
});

test('no card produces an empty list rather than an assumed schedule', () => {
    assert.deepEqual(cardSchedules([], new Date(2026, 10, 10)), []);
    assert.deepEqual(cardSchedules(undefined, new Date(2026, 10, 10)), []);
});
