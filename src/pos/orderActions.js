// orderActions.js — Kumpulan aksi untuk order (verifikasi, cancel, dsb.) di sisi client.
// Beradaptasi dengan EXP-Za (Expo Router) dan API backend Seroo.

import { OrderActionError, ORDER_ACTION_ERROR_CODES } from "./orderActionError.js";

/**
 * Fungsi murni yang melakukan aksi terhadap order.
 * Cocok untuk unit test (tanpa Expo/React hooks).
 */
export async function executeOrderAction(api, action, orderId, payload = {}) {
  if (!api) throw new OrderActionError(ORDER_ACTION_ERROR_CODES.UNKNOWN_ERROR, "API tidak tersedia");
  let url;
  switch (action) {
    case "VERIFY_QRIS": {
      url = `/outlets/${payload.outletId}/orders/${orderId}/verify-qris`;
      await api.post(url, {});
      break;
    }
    case "CANCEL_ORDER": {
      url = `/outlets/${payload.outletId}/orders/${orderId}/cancel`;
      await api.post(url, {});
      break;
    }
    default:
      throw new OrderActionError(ORDER_ACTION_ERROR_CODES.UNSUPPORTED_ACTION, `Aksi "${action}" tidak didukung.`);
  }
  return { success: true };
}
