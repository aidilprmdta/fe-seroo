// stock-history.test.js — unit test helper detail persediaan & riwayat mutasi.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  movementLabel,
  stockStatus,
  findStock,
  buildMovementRows,
} from '../src/inventory/stockHistory.js';

test('stockStatus memakai perbandingan numerik (bukan string)', () => {
  // Regresi: "10" < "9" secara string true, tetapi 10 > 9 secara numerik.
  assert.equal(stockStatus({ quantity: '10.000', minimumQuantity: '9.000' }).label, 'Aman');
  assert.equal(stockStatus({ quantity: '9.000', minimumQuantity: '9.000' }).label, 'Menipis');
  assert.equal(stockStatus({ quantity: '0', minimumQuantity: '9.000' }).label, 'Habis');
  assert.equal(stockStatus({ quantity: '5', minimumQuantity: '0' }).label, 'Aman');
  assert.equal(stockStatus({}).label, 'Habis');
});

test('findStock mencari berdasarkan inventoryItemId', () => {
  const stocks = [
    { inventoryItemId: 'inv-1', name: 'Daun Teh', quantity: '2', minimumQuantity: '1' },
    { inventoryItemId: 'inv-2', name: 'Gula', quantity: '5', minimumQuantity: '2' },
  ];
  assert.equal(findStock(stocks, 'inv-2').name, 'Gula');
  assert.equal(findStock(stocks, 'inv-3'), null);
  assert.equal(findStock(undefined, 'inv-1'), null);
});

test('buildMovementRows memfilter riwayat per item dan mengurutkan terbaru', () => {
  const movements = [
    {
      id: 'm1',
      type: 'IN',
      quantity: '10.000',
      note: 'Pembelian',
      createdAt: '2026-11-19T03:00:00.000Z',
      inventoryItem: { id: 'inv-1', name: 'Daun Teh' },
      createdBy: { id: 'u1', name: 'Manager Rumbai' },
    },
    {
      id: 'm2',
      type: 'WASTE',
      quantity: '1.000',
      note: null,
      createdAt: '2026-11-21T03:00:00.000Z',
      inventoryItem: { id: 'inv-1', name: 'Daun Teh' },
      createdBy: { id: 'u2', name: 'Crew Rumbai' },
    },
    {
      id: 'm3',
      type: 'IN',
      quantity: '4.000',
      note: null,
      createdAt: '2026-11-20T03:00:00.000Z',
      inventoryItem: { id: 'inv-2', name: 'Gula' },
      createdBy: null,
    },
  ];
  const rows = buildMovementRows(movements, 'inv-1');
  assert.deepEqual(rows.map((row) => row.id), ['m2', 'm1']);
  assert.equal(rows[0].typeLabel, 'Waste');
  assert.equal(rows[0].actor, 'Crew Rumbai');
  assert.equal(rows[1].actor, 'Manager Rumbai');
  assert.equal(buildMovementRows(movements, 'inv-2').length, 1);
  assert.deepEqual(buildMovementRows(undefined, 'inv-1'), []);
});

test('movementLabel memetakan tipe mutasi ke label Indonesia', () => {
  assert.equal(movementLabel('IN'), 'Masuk');
  assert.equal(movementLabel('ADJUSTMENT'), 'Penyesuaian');
  assert.equal(movementLabel('TRANSFER_IN'), 'Transfer masuk');
  assert.equal(movementLabel('UNKNOWN_TYPE'), 'UNKNOWN_TYPE');
  assert.equal(movementLabel(null), '-');
});
