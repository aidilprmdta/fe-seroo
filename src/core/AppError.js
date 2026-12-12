/**
 * Base error class for mobile API, repository, and domain errors.
 * Encapsulates HTTP status, domain code, and payload metadata.
 */
export class AppError extends Error {
  #status;
  #code;
  #data;

  constructor(message, status = 0, code = "UNKNOWN", data = null) {
    super(message);
    this.name = new.target.name;
    this.#status = status;
    this.#code = code;
    this.#data = data;
  }

  get status() {
    return this.#status;
  }

  get code() {
    return this.#code;
  }

  get data() {
    return this.#data;
  }

  isRetryable() {
    return this.#status === 0 || this.#status >= 500;
  }
}
