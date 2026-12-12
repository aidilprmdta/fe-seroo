import { fetchText } from './api.js';
import { BaseApiClient } from '../core/BaseApiClient.js';

/**
 * OOP API client for daily/monthly reports, cash flow, and exports.
 */
export class ReportsApiClient extends BaseApiClient {
  async getDailyReport(outletId, date) {
    return this.request.get(`/outlets/${outletId}/reports/daily?date=${date}`);
  }

  async getMonthlyReport(outletId, monthKey) {
    return this.request.get(
      `/outlets/${outletId}/reports/monthly?month=${this.encodeSegment(monthKey)}`,
    );
  }

  async getCashFlow(outletId, params = {}) {
    return this.request.get(this.buildPath(`/outlets/${outletId}/reports/cash-flow`, params));
  }

  async exportReport(outletId, format, params = {}) {
    const path = this.buildPath(`/outlets/${outletId}/reports/export/${format}`, params);
    return fetchText(path);
  }
}

export function createReportsApi({ request }) {
  return new ReportsApiClient(request);
}
