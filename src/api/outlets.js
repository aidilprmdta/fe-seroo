import { BaseApiClient } from '../core/BaseApiClient.js';

/**
 * OOP API client for outlets and outlet membership access.
 */
export class OutletAccessApiClient extends BaseApiClient {
  async listOutlets() {
    return this.request.get('/outlets');
  }

  async getOutlet(outletId) {
    return this.request.get(`/outlets/${outletId}`);
  }

  async getMembers(outletId, params = {}) {
    return this.request.get(this.buildPath(`/outlets/${outletId}/members`, params));
  }

  async assignMember(outletId, data) {
    const response = await this.request.post(`/outlets/${outletId}/members`, data);
    return response.data;
  }

  async removeMember(outletId, memberId, options = {}) {
    const path = `/outlets/${this.encodeSegment(outletId)}/members/${this.encodeSegment(memberId)}`;
    return typeof this.request.delete === 'function'
      ? this.request.delete(path, options)
      : this.request.del(path, options);
  }
}

export function createOutletAccessApi({ request }) {
  return new OutletAccessApiClient(request);
}
