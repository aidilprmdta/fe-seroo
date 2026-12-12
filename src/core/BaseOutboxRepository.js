/**
 * Abstract base repository for offline outbox persistence.
 * Defines the contract implemented by SQLite and Web storage repositories.
 */
export class BaseOutboxRepository {
  constructor() {
    if (new.target === BaseOutboxRepository) {
      throw new TypeError("BaseOutboxRepository is abstract and cannot be instantiated directly.");
    }
  }

  async initialize() {
    throw new Error("Method initialize() must be implemented.");
  }

  async insert(_record) {
    throw new Error("Method insert() must be implemented.");
  }

  async find(_clientTransactionId) {
    throw new Error("Method find() must be implemented.");
  }

  async list(_scope) {
    throw new Error("Method list() must be implemented.");
  }

  async update(_record) {
    throw new Error("Method update() must be implemented.");
  }
}
