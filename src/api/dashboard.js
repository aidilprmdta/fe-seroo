import { BaseApiClient } from '../core/BaseApiClient.js';

/**
 * OOP API client for outlet dashboard data.
 */
export class DashboardApiClient extends BaseApiClient {
  async getDashboard(outletId) {
    return this.request.get(`/outlets/${outletId}/dashboard`);
  }
}

export function createDashboardApi({ request }) {
  return new DashboardApiClient(request);
}
