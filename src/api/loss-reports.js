import { BaseApiClient } from '../core/BaseApiClient.js';

/**
 * OOP API client for outlet loss reports.
 */
export class LossReportsApiClient extends BaseApiClient {
  async listLossReports(outletId, params = {}) {
    const path = this.buildPath(
      `/outlets/${this.encodeSegment(outletId)}/loss-reports`,
      params,
    );
    const response = await this.request.get(path);
    return response?.data ?? response;
  }

  async createLossReport(outletId, data) {
    const response = await this.request.post(
      `/outlets/${this.encodeSegment(outletId)}/loss-reports`,
      data,
    );
    return response?.data ?? response;
  }

  async reviewLossReport(outletId, reportId, data) {
    const response = await this.request.patch(
      `/outlets/${this.encodeSegment(outletId)}/loss-reports/${this.encodeSegment(reportId)}/review`,
      data,
    );
    return response?.data ?? response;
  }
}

export function createLossReportsApi({ request }) {
  return new LossReportsApiClient(request);
}
