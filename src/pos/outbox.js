import { AppError } from "../core/AppError.js";

const OUTBOX_STATUSES = new Set([
  "queued",
  "syncing",
  "synced",
  "retryable_failure",
  "needs_review",
]);

function parseRecord(record) {
  return {
    ...record,
    payload: JSON.parse(record.payloadJson),
    serverOrder: record.serverOrderJson
      ? JSON.parse(record.serverOrderJson)
      : null,
  };
}

export class OutboxConflictError extends AppError {
  constructor() {
    super("ID transaksi lokal sudah digunakan dengan data berbeda.", 409, "OUTBOX_CONFLICT");
  }
}

/**
 * OOP manager for offline POS transaction outbox.
 */
export class PosOutbox {
  #repository;
  #now;

  constructor(repository, now = () => new Date()) {
    this.#repository = repository;
    this.#now = now;
  }

  async initialize() {
    await this.#repository.initialize();
  }

  async enqueue({ ownerUserId, outletId, payload }) {
    if (
      typeof ownerUserId !== "string" ||
      typeof outletId !== "string" ||
      payload?.clientTransactionId === undefined
    ) {
      throw new Error("Konteks antrean POS tidak lengkap.");
    }

    const record = {
      clientTransactionId: payload.clientTransactionId,
      ownerUserId,
      outletId,
      payloadJson: JSON.stringify(payload),
      status: "queued",
      serverOrderJson: null,
      errorCode: null,
      retryCount: 0,
      nextRetryAt: null,
      createdAt: this.#now().toISOString(),
      updatedAt: this.#now().toISOString(),
    };

    await this.#repository.insert(record);
    const saved = await this.#repository.find(record.clientTransactionId);
    if (
      !saved ||
      saved.ownerUserId !== ownerUserId ||
      saved.outletId !== outletId ||
      saved.payloadJson !== record.payloadJson
    ) {
      throw new OutboxConflictError();
    }
    return parseRecord(saved);
  }

  async listRecent({ ownerUserId, outletId }) {
    const records = await this.#repository.list({ ownerUserId, outletId });
    return records.map(parseRecord);
  }

  async markNeedsReview({ ownerUserId }) {
    if (typeof ownerUserId !== "string") {
      throw new Error("Pemilik antrean POS tidak valid.");
    }
    if (!this.#repository.markNeedsReview) return 0;
    return this.#repository.markNeedsReview({ ownerUserId });
  }

  async requeueSessionOrders({ ownerUserId, outletId }) {
    if (!ownerUserId || !outletId) return 0;
    if (this.#repository.requeueSessionOrders) {
      return this.#repository.requeueSessionOrders({ ownerUserId, outletId });
    }
    const records = await this.#repository.list({ ownerUserId, outletId });
    let restored = 0;
    for (const rec of records) {
      if (rec.status === "needs_review" && rec.errorCode === "SESSION_ENDED_REVIEW") {
        await this.setStatus({
          clientTransactionId: rec.clientTransactionId,
          ownerUserId,
          outletId,
          status: "queued",
          errorCode: null,
        });
        restored++;
      }
    }
    return restored;
  }

  async listPending({ ownerUserId, outletId, force = false }) {
    const records = await this.#repository.list({ ownerUserId, outletId });
    return records
      .filter((record) =>
        ["queued", "syncing", "retryable_failure"].includes(record.status),
      )
      .filter(
        (record) =>
          force ||
          !record.nextRetryAt ||
          Date.parse(record.nextRetryAt) <= this.#now().getTime(),
      )
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
      .map(parseRecord);
  }

  // Keputusan Pra-UAT 10: Manager mengulang sinkron setelah penyebab ditolak
  // (mis. menu dinonaktifkan) diperbaiki di server.
  async retryNow({ clientTransactionId, ownerUserId, outletId }) {
    if (!clientTransactionId || !ownerUserId || !outletId) {
      throw new Error("Konteks antrean POS tidak lengkap.");
    }
    const current = await this.#repository.find(clientTransactionId);
    if (
      !current ||
      current.ownerUserId !== ownerUserId ||
      current.outletId !== outletId
    ) {
      throw new Error("Transaksi antrean POS tidak ditemukan.");
    }
    if (current.status !== "needs_review") {
      throw new Error("Hanya transaksi berstatus perlu peninjauan yang dapat disinkronkan ulang.");
    }
    if (this.#repository.retryNow) {
      return this.#repository.retryNow({ clientTransactionId, ownerUserId, outletId });
    }
    await this.setStatus({
      clientTransactionId,
      ownerUserId,
      outletId,
      status: "queued",
      errorCode: null,
    });
    return 1;
  }

  // Keputusan Pra-UAT 11: uang fisik sudah di laci tetapi order ditolak server.
  // Manager menutup kasus ini dengan catatan audit, bukan menghapus data.
  async resolveManually({ clientTransactionId, ownerUserId, outletId, note }) {
    if (!clientTransactionId || !ownerUserId || !outletId) {
      throw new Error("Konteks antrean POS tidak lengkap.");
    }
    const reason = typeof note === "string" ? note.trim() : "";
    if (reason.length < 5) {
      throw new Error("Catatan penyelesaian wajib diisi minimal 5 karakter.");
    }
    const current = await this.#repository.find(clientTransactionId);
    if (
      !current ||
      current.ownerUserId !== ownerUserId ||
      current.outletId !== outletId
    ) {
      throw new Error("Transaksi antrean POS tidak ditemukan.");
    }
    if (current.status !== "needs_review") {
      throw new Error("Hanya transaksi berstatus perlu peninjauan yang dapat ditandai selesai.");
    }
    if (this.#repository.resolveManually) {
      return this.#repository.resolveManually({
        clientTransactionId,
        ownerUserId,
        outletId,
        note: reason,
      });
    }
    await this.setStatus({
      clientTransactionId,
      ownerUserId,
      outletId,
      status: "synced",
      errorCode: "RESOLVED_MANUALLY",
    });
    return 1;
  }

  // Keputusan Pra-UAT 12: antrean offline lebih dari 24 jam menahan transaksi
  // baru, supaya sinkronisasi basi tidak mendistorsi laporan yang sudah closing.
  async isQueueStale({ ownerUserId, outletId, maxAgeMs = 24 * 60 * 60 * 1000 }) {
    if (!ownerUserId || !outletId) return { stale: false, oldestCreatedAt: null };

    let oldestCreatedAt = null;
    if (this.#repository.oldestPendingCreatedAt) {
      oldestCreatedAt = await this.#repository.oldestPendingCreatedAt({ ownerUserId, outletId });
    } else {
      const records = await this.#repository.list({ ownerUserId, outletId });
      const pending = records
        .filter((record) =>
          ["queued", "syncing", "retryable_failure", "needs_review"].includes(record.status),
        )
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
      oldestCreatedAt = pending[0]?.createdAt ?? null;
    }

    if (!oldestCreatedAt) return { stale: false, oldestCreatedAt: null };
    const ageMs = this.#now().getTime() - Date.parse(oldestCreatedAt);
    return { stale: ageMs > maxAgeMs, oldestCreatedAt, ageMs };
  }

  async setStatus({
    clientTransactionId,
    ownerUserId,
    outletId,
    status,
    serverOrder = null,
    errorCode = null,
    retryCount,
    nextRetryAt = null,
  }) {
    if (!OUTBOX_STATUSES.has(status)) {
      throw new Error("Status antrean POS tidak valid.");
    }
    const current = await this.#repository.find(clientTransactionId);
    if (
      !current ||
      current.ownerUserId !== ownerUserId ||
      current.outletId !== outletId
    ) {
      throw new Error("Transaksi antrean POS tidak ditemukan.");
    }
    await this.#repository.update({
      clientTransactionId,
      ownerUserId,
      outletId,
      status,
      serverOrderJson: serverOrder ? JSON.stringify(serverOrder) : null,
      errorCode,
      retryCount: retryCount ?? current.retryCount,
      nextRetryAt:
        status === "retryable_failure" ? nextRetryAt : null,
      updatedAt: this.#now().toISOString(),
    });
  }
}

export function createPosOutbox(repository, now = () => new Date()) {
  return new PosOutbox(repository, now);
}
