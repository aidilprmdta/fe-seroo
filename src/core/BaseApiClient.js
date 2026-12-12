/**
 * Abstract base class for all mobile API clients.
 * Encapsulates the HTTP request transport and provides shared URL/query helpers.
 */
export class BaseApiClient {
  #request;

  constructor(request) {
    if (new.target === BaseApiClient) {
      throw new TypeError("BaseApiClient is abstract and cannot be instantiated directly.");
    }
    this.#request = request;
  }

  get request() {
    return this.#request;
  }

  buildPath(basePath, params = {}) {
    const query = new URLSearchParams(params).toString();
    return query ? `${basePath}?${query}` : basePath;
  }

  encodeSegment(value) {
    return encodeURIComponent(value);
  }
}
