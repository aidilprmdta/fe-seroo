import { BaseApiClient } from '../core/BaseApiClient.js';

/**
 * OOP API client for daily/monthly closings and cash openings.
 */
export class ClosingsApiClient extends BaseApiClient {
  async listClosings(outletId, params = {}) {
    return this.request.get(this.buildPath(`/outlets/${outletId}/closings`, params));
  }

  async getClosingPreview(outletId, params = {}) {
    return this.request.get(this.buildPath(`/outlets/${outletId}/closings/preview`, params));
  }

  async createClosing(outletId, data) {
    const response = await this.request.post(`/outlets/${outletId}/closings`, data);
    return response.data;
  }

  async reopenClosing(outletId, closingId, data) {
    const response = await this.request.post(`/outlets/${outletId}/closings/reopen`, data);
    return response.data;
  }

  async updateCashDifference(outletId, closingId, data) {
    const response = await this.request.patch(
      `/outlets/${outletId}/closings/${closingId}/cash-difference`,
      data,
    );
    return response.data;
  }

  async getCashOpening(outletId, periodKey) {
    return this.request.get(`/outlets/${outletId}/cash-openings/${periodKey}`);
  }

  async createCashOpening(outletId, data) {
    const response = await this.request.post(`/outlets/${outletId}/cash-openings`, data);
    return response.data;
  }
}

export function createClosingsApi({ request }) {
  return new ClosingsApiClient(request);
}
