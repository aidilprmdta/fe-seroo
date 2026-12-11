// notifications-grouping.test.js — pengelompokan notifikasi per hari.
import assert from 'node:assert/strict';
import test from 'node:test';
import { groupByDay } from '../src/notifications/grouping.js';

const items = [
  { id: 'a', createdAt: '2026-11-15T03:00:00.000Z' },
  { id: 'b', createdAt: '2026-11-15T01:00:00.000Z' },
  { id: 'c', createdAt: '2026-11-14T13:00:00.000Z' },
  { id: 'd', createdAt: '2026-11-14T11:00:00.000Z' },
];

test('groupByDay menggabungkan item pada hari yang sama tanpa mengubah urutan', () => {
  const groups = groupByDay(items);
  assert.equal(groups.length, 2);
  assert.notEqual(groups[0].day, groups[1].day);
  assert.deepEqual(
    groups[0].items.map((item) => item.id),
    ['a', 'b'],
  );
  assert.deepEqual(
    groups[1].items.map((item) => item.id),
    ['c', 'd'],
  );
  // Objek asli dipakai ulang, bukan salinan.
  assert.equal(groups[0].items[0], items[0]);
});

test('groupByDay menangani daftar kosong', () => {
  assert.deepEqual(groupByDay([]), []);
  assert.deepEqual(groupByDay(), []);
});
