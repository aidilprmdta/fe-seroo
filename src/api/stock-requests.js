import { BaseApiClient } from '../core/BaseApiClient.js';

/**
 * OOP API client for internal stock requests.
 */
export class StockRequestsApiClient extends BaseApiClient {
  async listRequests(outletId, params = {}) {
    return this.request.get(this.buildPath(`/outlets/${outletId}/stock-requests`, params));
  }

  async createRequest(outletId, data) {
    return this.request.post(`/outlets/${outletId}/stock-requests`, data);
  }

  async processRequest(outletId, requestId, data) {
    const response = await this.request.patch(
      `/outlets/${outletId}/stock-requests/${requestId}`,
      data,
    );
    return response.data;
  }
}

export function createStockRequestsApi({ request }) {
  return new StockRequestsApiClient(request);
}
