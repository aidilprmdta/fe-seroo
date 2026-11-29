// Pure helpers for Crew receipt preview: strict single-order mapping without cross-order fallback.

export function extractOrderFromResponse(response) {
  const order = response?.data?.order ?? response?.order ?? null;
  if (!order || typeof order !== 'object' || typeof order.id !== 'string') {
    return null;
  }
  return order;
}

export function buildReceiptSummary(order) {
  if (!order) return null;

  const items = Array.isArray(order.items)
    ? order.items.filter((item) => !item.cancelledAt)
    : [];

  return {
    id: order.id,
    orderNumber: order.orderNumber || order.id,
    items,
    subtotal: Number(order.subtotal ?? order.total ?? 0),
    total: Number(order.total ?? 0),
    paymentMethod: order.paymentMethod || '-',
    paymentStatus: order.paymentStatus || '-',
    cashierName: order.crew?.name || '-',
    createdAt: order.createdAt ? new Date(order.createdAt) : null,
  };
}
