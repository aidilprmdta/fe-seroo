import { BaseApiClient } from "../core/BaseApiClient.js";
import { AppError } from "../core/AppError.js";
export class AdminAccountApiError extends AppError {
  constructor(code, status, message) {
    super(message, status, code);
  }
}

function invalidResponse() {
  return new AdminAccountApiError(
    "INVALID_RESPONSE",
    502,
    "Respons manajemen akun dari server tidak sesuai kontrak.",
  );
}

export class AdminAccountApi extends BaseApiClient {
  constructor({ request }) {
    super(request);
  }

    async getAccounts(page = 1, pageSize = 50) {
      const path = `/api/v1/admin/accounts?page=${page}&pageSize=${pageSize}`;
      const data = await this.request(path);
      if (
        !data ||
        !Array.isArray(data.accounts) ||
        typeof data.hasNextPage !== "boolean"
      ) {
        throw invalidResponse();
      }
      return data;
    }

    async getOutlets() {
      const data = await this.request("/api/v1/admin/outlets");
      if (!data || !Array.isArray(data.outlets)) {
        throw invalidResponse();
      }
      return data;
    }

    async createAccount(payload) {
      const data = await this.request("/api/v1/admin/accounts", {
        method: "POST",
        body: payload,
      });
      if (!data || !data.account) {
        throw invalidResponse();
      }
      return data;
    }

    async updateAccount(userId, payload) {
      const path = `/api/v1/admin/accounts/${encodeURIComponent(userId)}`;
      const data = await this.request(path, {
        method: "PATCH",
        body: payload,
      });
      if (!data || !data.account) {
        throw invalidResponse();
      }
      return data;
    }

    async setAccountActive(userId, isActive) {
      const path = `/api/v1/admin/accounts/${encodeURIComponent(userId)}/status`;
      const data = await this.request(path, {
        method: "PATCH",
        body: { isActive },
      });
      if (!data || !data.account) {
        throw invalidResponse();
      }
      return data;
    }

    async resetPassword(userId, reason) {
      const path = `/api/v1/admin/accounts/${encodeURIComponent(userId)}/reset-password`;
      const data = await this.request(path, { method: "POST", body: { reason } });
      if (
        !data ||
        typeof data.temporaryPassword !== "string" ||
        data.temporaryPassword.length < 12 ||
        data.mustChangePassword !== true
      ) {
        throw invalidResponse();
      }
      return data;
    }
}

export function createAdminAccountApi({ request }) {
  return new AdminAccountApi({ request });
}
