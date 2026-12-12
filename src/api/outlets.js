import { AppError } from "../core/AppError.js";
import { BaseApiClient } from '../core/BaseApiClient.js';

export class OutletAccessApiError extends AppError {
  constructor(code, status, message) {
    super(message, status, code);
  }
}

function invalidResponse() {
  return new OutletAccessApiError(
    'INVALID_RESPONSE',
    502,
    'Respons data anggota outlet dari server tidak sesuai kontrak.',
  );
}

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
    const response = await this.request.get(this.buildPath(`/outlets/${outletId}/members`, params));
    if (!Array.isArray(response?.data?.members)) {
      throw invalidResponse();
    }
    return response;
  }

  async assignMember(outletId, data) {
    const response = await this.request.post(`/outlets/${outletId}/members`, data);
    if (!response?.data?.membership) {
      throw invalidResponse();
    }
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
