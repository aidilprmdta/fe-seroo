import { BaseApiClient } from '../core/BaseApiClient.js';

/**
 * OOP API client for inventory items, stocks, and movements.
 */
export class InventoryApiClient extends BaseApiClient {
  // Master bahan baku global (Admin Pusat); bukan stok per outlet.
  async listItems() {
    const data = await this.request.get('/inventory-items');
    return data?.data?.items || [];
  }

  async createItem(payload) {
    const response = await this.request.post('/inventory-items', payload);
    return response?.data?.item ?? null;
  }

  async updateItem(itemId, payload) {
    const response = await this.request.patch(`/inventory-items/${itemId}`, payload);
    return response?.data?.item ?? null;
  }

  async deleteItem(itemId) {
    const response = await this.request.delete(`/inventory-items/${itemId}`);
    return response?.data ?? null;
  }

  async getStock(outletId, params = {}) {
    const path = this.buildPath(`/outlets/${outletId}/stocks`, params);
    return this.request.get(path);
  }

  async getStockMovements(outletId, params = {}) {
    const path = this.buildPath(`/outlets/${outletId}/stock-movements`, params);
    return this.request.get(path);
  }

  async getStockAlerts(outletId) {
    return this.request.get(`/outlets/${outletId}/stocks/alerts`);
  }

  async createStockReceipt(outletId, data) {
    const response = await this.request.post(`/outlets/${outletId}/stock-movements`, data);
    return response.data;
  }

  async createStockAdjustment(outletId, data) {
    const response = await this.request.post(`/outlets/${outletId}/stock-movements`, data);
    return response.data;
  }
}

export function createInventoryApi({ request }) {
  return new InventoryApiClient(request);
}
