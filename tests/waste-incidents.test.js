// waste-incidents.test.js — unit test helper penggabungan insiden waste & kehilangan.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INCIDENT_KIND,
  buildIncidentRows,
  summarizeIncidents,
  findIncident,
  reviewBadge,
  reviewNoteError,
} from '../src/waste/incidents.js';

const wasteRecords = [
  {
    id: 'w1',
    itemName: 'Teh Tarik',
    quantity: '2.000',
    unit: 'cup',
    category: 'PRODUK_BATAL',
    description: 'Order dibatalkan',
    wasteDate: '2026-11-20T03:00:00.000Z',
    createdBy: { id: 'u1', name: 'Crew Rumbai' },
  },
  {
    id: 'w2',
    itemName: 'Susu Kental Manis',
    quantity: '1.000',
    unit: 'kaleng',
    category: 'Bahan Baku',
    description: null,
    wasteDate: '2026-11-22T03:00:00.000Z',
    createdBy: { id: 'u2', name: 'Manager Rumbai' },
  },
];

const lossReports = [
  {
    id: 'l1',
    itemName: 'Cup Large',
    quantity: '5.000',
    unit: 'pcs',
    reason: 'Rusak',
    description: null,
    status: 'PENDING',
    createdAt: '2026-11-21T03:00:00.000Z',
    reportedBy: { id: 'u1', name: 'Crew Rumbai' },
  },
];

test('buildIncidentRows menggabungkan waste & kehilangan, terbaru di atas', () => {
  const rows = buildIncidentRows({ wasteRecords, lossReports });
  assert.equal(rows.length, 3);
  assert.deepEqual(
    rows.map((row) => row.id),
    ['w2', 'l1', 'w1'],
  );
  const loss = rows.find((row) => row.id === 'l1');
  assert.equal(loss.kind, INCIDENT_KIND.LOSS);
  assert.equal(loss.review, 'PENDING');
  assert.equal(loss.reporter, 'Crew Rumbai');
  const waste = rows.find((row) => row.id === 'w1');
  assert.equal(waste.kind, INCIDENT_KIND.WASTE);
  assert.equal(waste.review, null);
  assert.equal(waste.category, 'PRODUK_BATAL');
});

test('summarizeIncidents menghitung waste, kehilangan, dan yang perlu review', () => {
  assert.deepEqual(summarizeIncidents({ wasteRecords, lossReports }), {
    wasteCount: 2,
    lossCount: 1,
    pendingReview: 1,
  });
  // meta.summary dari backend dipakai bila tersedia
  assert.deepEqual(
    summarizeIncidents({ wasteRecords, lossReports, summary: { PENDING: 3 } }),
    { wasteCount: 2, lossCount: 1, pendingReview: 3 },
  );
});

test('findIncident mencari berdasarkan kind dan id', () => {
  const records = { wasteRecords, lossReports };
  assert.equal(findIncident(records, INCIDENT_KIND.WASTE, 'w2').itemName, 'Susu Kental Manis');
  assert.equal(findIncident(records, INCIDENT_KIND.LOSS, 'l1').reason, 'Rusak');
  assert.equal(findIncident(records, INCIDENT_KIND.WASTE, 'l1'), null);
  assert.equal(findIncident({}, INCIDENT_KIND.LOSS, 'l1'), null);
});

test('reviewNoteError hanya mewajibkan catatan saat menolak', () => {
  assert.equal(reviewNoteError('CONFIRMED', ''), null);
  assert.equal(reviewNoteError('CONFIRMED', undefined), null);
  assert.match(reviewNoteError('REJECTED', '   '), /wajib diisi/);
  assert.equal(reviewNoteError('REJECTED', 'Tidak ada saksi'), null);
  assert.match(reviewNoteError('PENDING', 'x'), /tidak valid/);
});

test('reviewBadge memetakan status review ke label & tone', () => {
  assert.deepEqual(reviewBadge('PENDING'), { label: 'Menunggu', tone: 'warning' });
  assert.deepEqual(reviewBadge('CONFIRMED'), { label: 'Disetujui', tone: 'success' });
  assert.deepEqual(reviewBadge('REJECTED'), { label: 'Ditolak', tone: 'danger' });
  assert.deepEqual(reviewBadge(null), { label: '-', tone: 'default' });
});
