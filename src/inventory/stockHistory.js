// stockHistory.js — helper murni untuk detail persediaan & riwayat mutasi stok.
// Figma: 09 · Owner Mitra · Detail persediaan · Tablet.
export const MOVEMENT_TYPE_LABELS = {
  IN: 'Masuk',
  OUT: 'Keluar',
  WASTE: 'Waste',
  ADJUSTMENT: 'Penyesuaian',
  TRANSFER_IN: 'Transfer masuk',
  TRANSFER_OUT: 'Transfer keluar',
  LOSS: 'Kehilangan',
};

export function movementLabel(type) {
  return MOVEMENT_TYPE_LABELS[type] || type || '-';
}

export function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

// Status stok memakai perbandingan numerik (backend mengirim string desimal).
export function stockStatus(stock = {}) {
  const quantity = toNumber(stock.quantity);
  const minimum = toNumber(stock.minimumQuantity);
  if (quantity <= 0) return { label: 'Habis', tone: 'danger' };
  if (minimum > 0 && quantity <= minimum) return { label: 'Menipis', tone: 'warning' };
  return { label: 'Aman', tone: 'success' };
}

export function findStock(stocks = [], inventoryItemId) {
  return stocks.find((stock) => stock.inventoryItemId === inventoryItemId) || null;
}

export function buildMovementRows(movements = [], inventoryItemId) {
  return movements
    .filter((movement) => movement.inventoryItem?.id === inventoryItemId)
    .map((movement) => ({
      id: movement.id,
      type: movement.type,
      typeLabel: movementLabel(movement.type),
      quantity: movement.quantity ?? '-',
      note: movement.note || null,
      actor: movement.createdBy?.name || null,
      date: movement.createdAt || null,
    }))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}
