import { AppError } from "../core/AppError.js";

const STATUSES = new Set([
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
    serverWaste: record.serverWasteJson
      ? JSON.parse(record.serverWasteJson)
      : null,
  };
}

export class WasteOutboxConflictError extends AppError {
  constructor() {
    super("ID transaksi waste lokal sudah digunakan dengan data berbeda.", 409, "WASTE_OUTBOX_CONFLICT");
  }
}

/**
 * OOP manager for offline waste reporting outbox.
 */
export class WasteOutbox {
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
      typeof payload?.clientTransactionId !== "string"
    ) {
      throw new Error("Konteks antrean waste tidak lengkap.");
    }

    const record = {
      clientTransactionId: payload.clientTransactionId,
      ownerUserId,
      outletId,
      payloadJson: JSON.stringify(payload),
      status: "queued",
      serverWasteJson: null,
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
      throw new WasteOutboxConflictError();
    }
    return parseRecord(saved);
  }

  async listRecent({ ownerUserId, outletId }) {
    const records = await this.#repository.list({ ownerUserId, outletId });
    return records.map(parseRecord);
  }

  async markNeedsReview({ ownerUserId }) {
    if (typeof ownerUserId !== "string") {
      throw new Error("Pemilik antrean waste tidak valid.");
    }
    if (!this.#repository.markNeedsReview) return 0;
    return this.#repository.markNeedsReview({ ownerUserId });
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
      .map(parseRecord);
  }

  async setStatus({
    clientTransactionId,
    ownerUserId,
    outletId,
    status,
    serverWaste = null,
    errorCode = null,
    retryCount,
    nextRetryAt = null,
  }) {
    if (!STATUSES.has(status)) {
      throw new Error("Status antrean waste tidak valid.");
    }
    const current = await this.#repository.find(clientTransactionId);
    if (
      !current ||
      current.ownerUserId !== ownerUserId ||
      current.outletId !== outletId
    ) {
      throw new Error("Transaksi antrean waste tidak ditemukan.");
    }
    await this.#repository.update({
      clientTransactionId,
      ownerUserId,
      outletId,
      status,
      serverWasteJson: serverWaste ? JSON.stringify(serverWaste) : null,
      errorCode,
      retryCount: retryCount ?? current.retryCount,
      nextRetryAt:
        status === "retryable_failure" ? nextRetryAt : null,
      updatedAt: this.#now().toISOString(),
    });
  }
}

export function createWasteOutbox(repository, now = () => new Date()) {
  return new WasteOutbox(repository, now);
}
