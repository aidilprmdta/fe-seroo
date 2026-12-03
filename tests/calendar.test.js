// calendar.test.js — aritmetika grid kalender DateField.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMonthCells,
  parseDateKey,
  toDateKey,
} from '../src/lib/calendar.js';

test('toDateKey dan parseDateKey bolak-balik dengan padding', () => {
  assert.equal(toDateKey(2026, 0, 5), '2026-01-05');
  assert.deepEqual(parseDateKey('2026-01-05'), { year: 2026, month: 0, day: 5 });
  assert.equal(parseDateKey('2026-01-05') && toDateKey(2026, 0, 5), '2026-01-05');
  assert.equal(parseDateKey(''), null);
  assert.equal(parseDateKey('05-01-2026'), null);
});

test('buildMonthCells menaruh tanggal 1 pada kolom Senin-first yang benar', () => {
  // 1 Februari 2026 = Minggu → 6 sel kosong sebelum tanggal 1, sisanya padding.
  const feb = buildMonthCells(2026, 1);
  assert.equal(feb.length, 35);
  assert.equal(feb.slice(0, 6).every((cell) => cell === null), true);
  assert.equal(feb[6], 1);
  assert.equal(feb[6 + 27], 28);

  // 1 Desember 2026 = Selasa → 1 sel kosong di depan, 31 tanggal.
  const dec = buildMonthCells(2026, 11);
  assert.equal(dec[0], null);
  assert.equal(dec[1], 1);
  assert.equal(dec.filter((cell) => cell !== null).length, 31);
});

test('buildMonthCells menangani Februari kabisat', () => {
  const leap = buildMonthCells(2024, 1);
  assert.equal(leap.filter((cell) => cell !== null).length, 29);
  const common = buildMonthCells(2026, 1);
  assert.equal(common.filter((cell) => cell !== null).length, 28);
});
