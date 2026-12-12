import { BaseApiClient } from '../core/BaseApiClient.js';

/**
 * OOP API client for outlet audit logs.
 */
export class AuditApiClient extends BaseApiClient {
  async listOutletAuditLogs(outletId, params = {}) {
    const path = this.buildPath(
      `/outlets/${this.encodeSegment(outletId)}/audit-logs`,
      params,
    );
    return this.request.get(path);
  }
}

export function createAuditApi({ request }) {
  return new AuditApiClient(request);
}
