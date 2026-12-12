import { BaseOutboxRepository } from "../core/BaseOutboxRepository.js";

const STORAGE_KEY = "seroo_pos_order_outbox";

function getStorage() {
  if (
    typeof window !== "undefined" &&
    window.localStorage &&
    typeof window.localStorage.getItem === "function"
  ) {
    return window.localStorage;
  }
  return null;
}

/**
 * Web localStorage / in-memory implementation of BaseOutboxRepository.
 */
export class WebOutboxRepository extends BaseOutboxRepository {
  #customStorage;
  #memoryStore;

  constructor(customStorage = null) {
    super();
    this.#customStorage = customStorage;
    this.#memoryStore = new Map();
  }

  #loadAll() {
    const storage = this.#customStorage || getStorage();
    if (!storage) {
      return Array.from(this.#memoryStore.values());
    }
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return Array.from(this.#memoryStore.values());
    }
  }

  #saveAll(items) {
    const storage = this.#customStorage || getStorage();
    if (!storage) {
      this.#memoryStore = new Map(items.map((item) => [item.clientTransactionId, item]));
      return;
    }
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      this.#memoryStore = new Map(items.map((item) => [item.clientTransactionId, item]));
    }
  }

  async initialize() {
    // No-op for web storage
  }

  async insert(record) {
    const items = this.#loadAll();
    const existing = items.find(
      (it) => it.clientTransactionId === record.clientTransactionId,
    );
    if (!existing) {
      items.push({ ...record });
      this.#saveAll(items);
    }
  }

  async find(clientTransactionId) {
    const items = this.#loadAll();
    const item = items.find((it) => it.clientTransactionId === clientTransactionId);
    return item ? { ...item } : null;
  }

  async list({ ownerUserId, outletId }) {
    const items = this.#loadAll();
    return items
      .filter(
        (it) => it.ownerUserId === ownerUserId && it.outletId === outletId,
      )
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  }

  async markNeedsReview({ ownerUserId }) {
    const items = this.#loadAll();
    const eligibleStatuses = new Set(["queued", "syncing", "retryable_failure"]);
    let changes = 0;
    const nowIso = new Date().toISOString();

    const updated = items.map((it) => {
      if (it.ownerUserId === ownerUserId && eligibleStatuses.has(it.status)) {
        changes++;
        return {
          ...it,
          status: "needs_review",
          errorCode: "SESSION_ENDED_REVIEW",
          nextRetryAt: null,
          updatedAt: nowIso,
        };
      }
      return it;
    });

    if (changes > 0) {
      this.#saveAll(updated);
    }
    return changes;
  }

  async requeueSessionOrders({ ownerUserId, outletId }) {
    const items = this.#loadAll();
    let changes = 0;
    const nowIso = new Date().toISOString();

    const updated = items.map((it) => {
      if (
        it.ownerUserId === ownerUserId &&
        it.outletId === outletId &&
        it.status === "needs_review" &&
        it.errorCode === "SESSION_ENDED_REVIEW"
      ) {
        changes++;
        return {
          ...it,
          status: "queued",
          errorCode: null,
          nextRetryAt: null,
          updatedAt: nowIso,
        };
      }
      return it;
    });

    if (changes > 0) {
      this.#saveAll(updated);
    }
    return changes;
  }

  async update(record) {
    const items = this.#loadAll();
    const index = items.findIndex(
      (it) =>
        it.clientTransactionId === record.clientTransactionId &&
        it.ownerUserId === record.ownerUserId &&
        it.outletId === record.outletId,
    );

    if (index === -1) {
      throw new Error("Transaksi antrean POS tidak ditemukan.");
    }

    items[index] = {
      ...items[index],
      status: record.status,
      serverOrderJson: record.serverOrderJson,
      errorCode: record.errorCode,
      retryCount: record.retryCount,
      nextRetryAt: record.nextRetryAt,
      updatedAt: record.updatedAt,
    };

    this.#saveAll(items);
  }
}

export function createWebRepository(customStorage = null) {
  return new WebOutboxRepository(customStorage);
}
