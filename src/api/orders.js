import { BaseApiClient } from '../core/BaseApiClient.js';

/**
 * OOP API client for POS orders.
 */
export class OrdersApiClient extends BaseApiClient {
  async createOrder(outletId, orderData) {
    return this.request.post(`/outlets/${outletId}/orders`, orderData);
  }

  async getOrder(outletId, orderId) {
    return this.request.get(`/outlets/${outletId}/orders/${orderId}`);
  }

  async listOrders(outletId, params = {}) {
    const path = this.buildPath(`/outlets/${outletId}/orders`, params);
    return this.request.get(path);
  }

  async verifyQris(outletId, orderId, referenceNumber) {
    // RRN wajib: backend menolak verifikasi tanpa nomor referensi 6-24 digit.
    return this.request.post(
      `/outlets/${outletId}/orders/${orderId}/verify-qris`,
      { referenceNumber },
    );
  }

  // Menandai pembayaran belum diterima / nominal tidak sesuai → status order BELUM_LUNAS.
  async markPaymentNotReceived(outletId, orderId, payload = {}) {
    return this.request.post(
      `/outlets/${outletId}/orders/${orderId}/payment-unconfirmed`,
      payload,
    );
  }

  async cancelOrder(outletId, orderId, cancelData) {
    return this.request.post(`/outlets/${outletId}/orders/${orderId}/cancel`, cancelData);
  }

  async cancelItem(outletId, orderId, itemId, payload) {
    return this.request.post(
      `/outlets/${outletId}/orders/${orderId}/items/${itemId}/cancel`,
      payload,
    );
  }
}

export function createOrdersApi({ request }) {
  return new OrdersApiClient(request);
}
