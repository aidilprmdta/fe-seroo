import { BaseApiClient } from "../core/BaseApiClient.js";
// Notifikasi diturunkan dari data operasional backend (read-only).
export class NotificationsApi extends BaseApiClient {
  constructor({ request }) {
    super(request);
  }

    async getNotifications(outletId) {
      const data = await this.request(
        `/api/v1/outlets/${encodeURIComponent(outletId)}/notifications`,
      );
      const payload = data?.data;
      if (!payload || !Array.isArray(payload.notifications)) {
        const error = new Error("Respons notifikasi dari server tidak sesuai kontrak.");
        error.code = "INVALID_RESPONSE";
        throw error;
      }
      return payload;
    }
}

export function createNotificationsApi({ request }) {
  return new NotificationsApi({ request });
}
