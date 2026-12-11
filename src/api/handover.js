import { createApiClient } from './api.js';

// Kontrak: backend/src/shift-handover/routes.js (lihat mobile/docs/mobile/API-CONTRACT.md).
export function createHandoverApi({ request }) {
  return {
    async listHandovers(outletId, params = {}) {
      const query = new URLSearchParams(params).toString();
      const path = query
        ? `/outlets/${encodeURIComponent(outletId)}/requests?${query}`
        : `/outlets/${encodeURIComponent(outletId)}/requests`;
      const data = await request.get(path);
      return data;
    },
    async createHandover(outletId, payload) {
      const response = await request.post(
        `/outlets/${encodeURIComponent(outletId)}/request`,
        payload,
      );
      return response.data;
    },
    async reviewHandover(outletId, handoverId, payload) {
      const response = await request.patch(
        `/outlets/${encodeURIComponent(outletId)}/requests/${encodeURIComponent(handoverId)}`,
        payload,
      );
      return response.data;
    },
  };
}
