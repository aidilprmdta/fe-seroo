import { BaseApiClient } from '../core/BaseApiClient.js';

/**
 * OOP API client for outlet expenses and expense audits.
 */
export class ExpensesApiClient extends BaseApiClient {
  async getExpenses(outletId, params = {}) {
    return this.request.get(this.buildPath(`/outlets/${outletId}/expenses`, params));
  }

  async getExpenseCategories() {
    return this.request.get('/expense-categories');
  }

  async createExpense(outletId, data) {
    const response = await this.request.post(`/outlets/${outletId}/expenses`, data);
    return response.data;
  }

  async editExpense(outletId, expenseId, data) {
    const response = await this.request.patch(`/outlets/${outletId}/expenses/${expenseId}`, data);
    return response.data;
  }

  async cancelExpense(outletId, expenseId, data) {
    const response = await this.request.post(`/outlets/${outletId}/expenses/${expenseId}/cancel`, data);
    return response.data;
  }

  async getExpenseAudit(outletId, expenseId) {
    return this.request.get(`/outlets/${outletId}/expenses/${expenseId}/audit`);
  }
}

export function createExpensesApi({ request }) {
  return new ExpensesApiClient(request);
}
