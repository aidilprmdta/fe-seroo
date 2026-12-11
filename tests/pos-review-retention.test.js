import assert from "node:assert/strict";
import test from "node:test";
import { createPosOutbox } from "../src/pos/outbox.js";

const NOW = new Date("2026-12-09T10:00:00.000Z");
const OWNER = "user-crew";
const OUTLET = "outlet-rumbai";
const PENDING = ["queued", "syncing", "retryable_failure", "needs_review"];

function createRepo(records = []) {
  const map = new Map(records.map((record) => [record.clientTransactionId, { ...record }]));
  return {
    async initialize() {},
    async find(id) {
      return map.get(id) ?? null;
    },
    async list({ ownerUserId, outletId }) {
      return [...map.values()].filter(
        (record) => record.ownerUserId === ownerUserId && record.outletId === outletId,
      );
    },
    async update(record) {
      map.set(record.clientTransactionId, {
        ...map.get(record.clientTransactionId),
        ...record,
      });
    },
    async retryNow({ clientTransactionId }) {
      const record = map.get(clientTransactionId);
      record.status = "queued";
      record.errorCode = null;
      return 1;
    },
    async resolveManually({ clientTransactionId, note }) {
      const record = map.get(clientTransactionId);
      record.status = "synced";
      record.errorCode = "RESOLVED_MANUALLY";
      record.resolutionNote = note;
      return 1;
    },
    async oldestPendingCreatedAt({ ownerUserId, outletId }) {
      const pending = [...map.values()]
        .filter(
          (record) =>
            record.ownerUserId === ownerUserId &&
            record.outletId === outletId &&
            PENDING.includes(record.status),
        )
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
      return pending[0]?.createdAt ?? null;
    },
  };
}

function record({ id, status = "needs_review", hoursAgo = 0, errorCode = "CATALOG_ITEM_UNAVAILABLE" }) {
  return {
    clientTransactionId: id,
    ownerUserId: OWNER,
    outletId: OUTLET,
    payloadJson: JSON.stringify({ clientTransactionId: id }),
    status,
    serverOrderJson: null,
    errorCode,
    retryCount: 0,
    nextRetryAt: null,
    createdAt: new Date(NOW.getTime() - hoursAgo * 60 * 60 * 1000).toISOString(),
    updatedAt: NOW.toISOString(),
  };
}

test("Antrean kosong tidak dianggap basi", async () => {
  const outbox = createPosOutbox(createRepo(), () => NOW);
  const result = await outbox.isQueueStale({ ownerUserId: OWNER, outletId: OUTLET });
  assert.equal(result.stale, false);
});

test("Antrean pending lebih dari 24 jam dianggap basi, 23 jam belum", async () => {
  const fresh = createPosOutbox(createRepo([record({ id: "tx-1", hoursAgo: 23 })]), () => NOW);
  assert.equal((await fresh.isQueueStale({ ownerUserId: OWNER, outletId: OUTLET })).stale, false);

  const stale = createPosOutbox(createRepo([record({ id: "tx-2", hoursAgo: 25 })]), () => NOW);
  const result = await stale.isQueueStale({ ownerUserId: OWNER, outletId: OUTLET });
  assert.equal(result.stale, true);
  assert.equal(result.oldestCreatedAt, new Date(NOW.getTime() - 25 * 60 * 60 * 1000).toISOString());
});

test("Sinkron ulang hanya untuk needs_review dan mengembalikan status ke queued", async () => {
  const repo = createRepo([record({ id: "tx-3" })]);
  const outbox = createPosOutbox(repo, () => NOW);

  await outbox.retryNow({
    clientTransactionId: "tx-3",
    ownerUserId: OWNER,
    outletId: OUTLET,
  });
  const saved = await repo.find("tx-3");
  assert.equal(saved.status, "queued");
  assert.equal(saved.errorCode, null);

  await assert.rejects(
    outbox.retryNow({ clientTransactionId: "tx-3", ownerUserId: OWNER, outletId: OUTLET }),
    /perlu peninjauan/,
  );
});

test("Tandai selesai manual wajib catatan minimal 5 karakter", async () => {
  const repo = createRepo([record({ id: "tx-4" })]);
  const outbox = createPosOutbox(repo, () => NOW);

  await assert.rejects(
    outbox.resolveManually({
      clientTransactionId: "tx-4",
      ownerUserId: OWNER,
      outletId: OUTLET,
      note: "ok",
    }),
    /minimal 5 karakter/,
  );

  await outbox.resolveManually({
    clientTransactionId: "tx-4",
    ownerUserId: OWNER,
    outletId: OUTLET,
    note: "Uang fisik disetorkan, menu diaktifkan ulang",
  });
  const saved = await repo.find("tx-4");
  assert.equal(saved.status, "synced");
  assert.equal(saved.errorCode, "RESOLVED_MANUALLY");
  assert.match(saved.resolutionNote, /Uang fisik disetorkan/);
});
