export function createInventoryApi({ request }) {
  return {
    // Master bahan baku global (Admin Pusat); bukan stok per outlet.
    async listItems() {
      const data = await request.get('/inventory-items');
      return data?.data?.items || [];
    },
    async createItem(payload) {
      const response = await request.post('/inventory-items', payload);
      return response?.data?.item ?? null;
    },
    async updateItem(itemId, payload) {
      const response = await request.patch(`/inventory-items/${itemId}`, payload);
      return response?.data?.item ?? null;
    },
    async deleteItem(itemId) {
      const response = await request.delete(`/inventory-items/${itemId}`);
      return response?.data ?? null;
    },
    async getStock(outletId, params = {}) {
      const query = new URLSearchParams(params).toString();
      const path = query ? `/outlets/${outletId}/stocks?${query}` : `/outlets/${outletId}/stocks`;
      const data = await request.get(path);
      return data;
    },
    async getStockMovements(outletId, params = {}) {
      const query = new URLSearchParams(params).toString();
      const path = query ? `/outlets/${outletId}/stock-movements?${query}` : `/outlets/${outletId}/stock-movements`;
      const data = await request.get(path);
      return data;
    },
    async getStockAlerts(outletId) {
      const data = await request.get(`/outlets/${outletId}/stocks/alerts`);
      return data;
    },
    async createStockReceipt(outletId, data) {
    const response = await request.post(`/outlets/${outletId}/stock-movements`, data);
    return response.data;
    },
    async createStockAdjustment(outletId, data) {
    const response = await request.post(`/outlets/${outletId}/stock-movements`, data);
    return response.data;
    },
  };
}
