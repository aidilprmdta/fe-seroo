import { BaseApiClient } from '../core/BaseApiClient.js';

/**
 * OOP API client for Admin Pusat operations.
 */
export class AdminApiClient extends BaseApiClient {
  async listAccounts(params = {}) {
    return this.request.get(this.buildPath('/admin/accounts', params));
  }

  async listOutlets(params = {}) {
    return this.request.get(this.buildPath('/admin/outlets', params));
  }

  async createAccount(data) {
    const response = await this.request.post('/admin/accounts', data);
    return response.data;
  }

  async updateAccountStatus(userId, data) {
    const response = await this.request.patch(`/admin/accounts/${userId}/status`, data);
    return response.data;
  }

  async resetAccountPassword(userId, reason) {
    return this.request.post(`/admin/accounts/${userId}/reset-password`, { reason });
  }

  async createOutlet(data) {
    return this.request.post('/admin/outlets', data);
  }

  async updateOutlet(outletId, data) {
    return this.request.patch(`/admin/outlets/${outletId}`, data);
  }

  async listAuditLogs(params = {}) {
    return this.request.get(this.buildPath('/admin/audit-logs', params));
  }
}

export function createAdminApi({ request }) {
  return new AdminApiClient(request);
}
