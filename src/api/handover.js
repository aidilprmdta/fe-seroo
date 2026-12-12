import { BaseApiClient } from '../core/BaseApiClient.js';

/**
 * OOP API client for shift handovers.
 * Kontrak: backend/src/shift-handover/routes.js (lihat mobile/docs/mobile/API-CONTRACT.md).
 */
export class HandoverApiClient extends BaseApiClient {
  async listHandovers(outletId, params = {}) {
    const path = this.buildPath(
      `/outlets/${this.encodeSegment(outletId)}/requests`,
      params,
    );
    return this.request.get(path);
  }

  async createHandover(outletId, payload) {
    const response = await this.request.post(
      `/outlets/${this.encodeSegment(outletId)}/request`,
      payload,
    );
    return response.data;
  }

  async reviewHandover(outletId, handoverId, payload) {
    const response = await this.request.patch(
      `/outlets/${this.encodeSegment(outletId)}/requests/${this.encodeSegment(handoverId)}`,
      payload,
    );
    return response.data;
  }
}

export function createHandoverApi({ request }) {
  return new HandoverApiClient(request);
}
