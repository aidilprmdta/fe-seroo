// closing-export.test.js — unit test query ekspor periode closing.
import assert from 'node:assert/strict';
import test from 'node:test';
import { closingExportQuery } from '../src/lib/closingExport.js';
import { buildReportLines, createReportXlsx } from '../src/lib/reportFiles.js';

test('laporan ekspor memakai nama outlet, bukan id internal', () => {
  const report = {
    outletId: 'cmx28mcw90011ucpk5qmyxy6r',
    period: { type: 'DAILY', timezone: 'Asia/Jakarta' },
    summary: {},
    paymentSummary: {},
  };

  const lines = buildReportLines(report, '2026-11-14', 'Seroo Rumbai (Pilot)');
  assert.ok(lines.includes('Outlet: Seroo Rumbai (Pilot)'));
  assert.ok(!lines.some((line) => line.includes('cmx28mcw90011ucpk5qmyxy6r')));

  const xlsxText = new TextDecoder('latin1').decode(
    createReportXlsx(report, '2026-11-14', 'Seroo Rumbai (Pilot)'),
  );
  assert.ok(xlsxText.includes('Seroo Rumbai (Pilot)'));
  assert.ok(!xlsxText.includes('cmx28mcw90011ucpk5qmyxy6r'));
});

test('closingExportQuery memetakan closing harian dan bulanan', () => {
  assert.deepEqual(closingExportQuery({ closingType: 'DAILY', periodKey: '2026-11-26' }), {
    type: 'DAILY',
    isMonthly: false,
    periodKey: '2026-11-26',
    filenameBase: 'laporan-seroo-2026-11-26',
  });
  assert.deepEqual(closingExportQuery({ closingType: 'MONTHLY', periodKey: '2026-11' }), {
    type: 'MONTHLY',
    isMonthly: true,
    periodKey: '2026-11',
    filenameBase: 'laporan-seroo-2026-11',
  });
  // Field `type` dipakai beberapa DTO lama.
  assert.equal(closingExportQuery({ type: 'MONTHLY', periodKey: '2026-11' }).isMonthly, true);
  assert.equal(closingExportQuery({ closingType: 'DAILY' }), null);
  assert.equal(closingExportQuery(null), null);
});
