// handover-api.test.js — kontrak klien serah terima shift (shift-handover backend).
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHandoverApi } from '../src/api/handover.js';

function mockRequest() {
  const calls = [];
  return {
    calls,
    async get(path) {
      calls.push(['GET', path]);
      return { data: { handovers: [] } };
    },
    async post(path, body) {
      calls.push(['POST', path, body]);
      return { data: { handover: { id: 'h1', status: 'PENDING' } } };
    },
    async patch(path, body) {
      calls.push(['PATCH', path, body]);
      return { data: { handover: { id: 'h1', status: body.status } } };
    },
  };
}

test('listHandovers memakai query status bila ada', async () => {
  const request = mockRequest();
  const api = createHandoverApi({ request });
  await api.listHandovers('outlet-rumbai');
  await api.listHandovers('outlet-rumbai', { status: 'PENDING' });
  assert.deepEqual(request.calls, [
    ['GET', '/outlets/outlet-rumbai/requests'],
    ['GET', '/outlets/outlet-rumbai/requests?status=PENDING'],
  ]);
});

test('createHandover mengirim payload dan mengembalikan handover', async () => {
  const request = mockRequest();
  const api = createHandoverApi({ request });
  const result = await api.createHandover('outlet-rumbai', {
    currentOutlet: 'outlet-rumbai',
    nextOutlet: 'outlet-rumbai',
    summary: 'Shift pagi ke sore',
  });
  assert.equal(request.calls[0][0], 'POST');
  assert.equal(request.calls[0][1], '/outlets/outlet-rumbai/request');
  assert.equal(request.calls[0][2].summary, 'Shift pagi ke sore');
  assert.equal(result.handover.status, 'PENDING');
});

test('reviewHandover mengirim status dan catatan keputusan', async () => {
  const request = mockRequest();
  const api = createHandoverApi({ request });
  await api.reviewHandover('outlet-rumbai', 'h1', { status: 'REJECTED', notes: 'Kas belum dihitung' });
  assert.deepEqual(request.calls[0], [
    'PATCH',
    '/outlets/outlet-rumbai/requests/h1',
    { status: 'REJECTED', notes: 'Kas belum dihitung' },
  ]);
});
