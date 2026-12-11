export function createOrdersApi({ request }) {
  return {
    async createOrder(outletId, orderData) {
      const data = await request.post(`/outlets/${outletId}/orders`, orderData);
      return data;
    },
    async getOrder(outletId, orderId) {
      const data = await request.get(`/outlets/${outletId}/orders/${orderId}`);
      return data;
    },
    async listOrders(outletId, params = {}) {
      const query = new URLSearchParams(params).toString();
      const path = query ? `/outlets/${outletId}/orders?${query}` : `/outlets/${outletId}/orders`;
      const data = await request.get(path);
      return data;
    },
    async verifyQris(outletId, orderId, referenceNumber) {
      // RRN wajib: backend menolak verifikasi tanpa nomor referensi 6-24 digit.
      const data = await request.post(
        `/outlets/${outletId}/orders/${orderId}/verify-qris`,
        { referenceNumber },
      );
      return data;
    },
    // Menandai pembayaran belum diterima / nominal tidak sesuai → status order BELUM_LUNAS.
    async markPaymentNotReceived(outletId, orderId, payload = {}) {
      const data = await request.post(
        `/outlets/${outletId}/orders/${orderId}/payment-unconfirmed`,
        payload,
      );
      return data;
    },
    async cancelOrder(outletId, orderId, cancelData) {
      const data = await request.post(`/outlets/${outletId}/orders/${orderId}/cancel`, cancelData);
      return data;
    },
    async cancelItem(outletId, orderId, itemId, payload) {
      const data = await request.post(
        `/outlets/${outletId}/orders/${orderId}/items/${itemId}/cancel`,
        payload,
      );
      return data;
    },
  };
}
