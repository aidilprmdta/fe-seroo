import { BaseApiClient } from '../core/BaseApiClient.js';

/**
 * OOP API client for outlet waste reporting.
 */
export class WasteApiClient extends BaseApiClient {
  async listWaste(outletId, params = {}) {
    const path = this.buildPath(`/outlets/${outletId}/waste`, params);
    return this.request.get(path);
  }

  async createWaste(outletId, data) {
    const response = await this.request.post(`/outlets/${outletId}/waste`, data);
    return response.data;
  }
}

export function createWasteApi({ request }) {
  return new WasteApiClient(request);
}
