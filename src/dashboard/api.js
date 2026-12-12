import { BaseApiClient } from "../core/BaseApiClient.js";
import { AppError } from "../core/AppError.js";
export class DashboardApiError extends AppError {
  constructor(code, status, message) {
    super(message, status, code);
  }
}

function invalidResponse() {
  return new DashboardApiError(
    "INVALID_RESPONSE",
    502,
    "Respons dashboard dari server tidak sesuai kontrak.",
  );
}

export class DashboardApi extends BaseApiClient {
  constructor({ request }) {
    super(request);
  }

    async getDashboard(outletId) {
      const path = `/api/v1/outlets/${encodeURIComponent(outletId)}/dashboard`;
      const data = await this.request(path);
      if (
        !data ||
        !data.outlet ||
        !data.sales ||
        !data.expenses ||
        typeof data.netBalance !== "string" ||
        !data.stock ||
        !data.waste ||
        !data.closingStatus ||
        !Array.isArray(data.activities)
      ) {
        throw invalidResponse();
      }
      return data;
    }
}

export function createDashboardApi({ request }) {
  return new DashboardApi({ request });
}
