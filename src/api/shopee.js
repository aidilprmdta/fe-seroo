// ShopeeFood API client — order dibuat lewat endpoint POS biasa dengan
// platformOrderId (lihat backend/src/pos/routes.js). Modul ini untuk
// daftar & update status penyerahan driver (backend/src/shopee-food/routes.js).

import { BaseApiClient } from '../core/BaseApiClient.js';

/**
 * OOP API client for ShopeeFood delivery order tracking.
 */
export class ShopeeApiClient extends BaseApiClient {
  async listPendingOrders(outletId, params = {}) {
    return this.request.get(this.buildPath(`/outlets/${outletId}/shopee-orders`, params));
  }

  async updateOrderStatus(outletId, orderId, statusData) {
    return this.request.patch(
      `/outlets/${outletId}/orders/${orderId}/status`,
      statusData,
    );
  }
}

export function createShopeeApi({ request }) {
  return new ShopeeApiClient(request);
}
