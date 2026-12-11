// incidents.js — helper murni untuk menggabungkan insiden waste & kehilangan.
// Dipakai layar "Waste / kehilangan" (Figma 05) dan "Detail insiden" (Figma 10).
export const INCIDENT_KIND = { WASTE: 'WASTE', LOSS: 'LOSS' };

const REVIEW_LABELS = { PENDING: 'Menunggu', CONFIRMED: 'Disetujui', REJECTED: 'Ditolak' };
const REVIEW_TONES = { PENDING: 'warning', CONFIRMED: 'success', REJECTED: 'danger' };

export function reviewBadge(status) {
  return {
    label: REVIEW_LABELS[status] || status || '-',
    tone: REVIEW_TONES[status] || 'default',
  };
}

function toIso(value) {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function buildIncidentRows({ wasteRecords = [], lossReports = [] } = {}) {
  const wasteRows = wasteRecords.map((record) => ({
    kind: INCIDENT_KIND.WASTE,
    id: record.id,
    itemName: record.itemName || 'Item',
    quantity: record.quantity ?? '-',
    unit: record.unit || '',
    category: record.category || '-',
    description: record.description || null,
    date: toIso(record.wasteDate || record.createdAt),
    reporter: record.createdBy?.name || null,
    review: null, // waste tidak memiliki alur review pada MVP
  }));

  const lossRows = lossReports.map((report) => ({
    kind: INCIDENT_KIND.LOSS,
    id: report.id,
    itemName: report.itemName || 'Item',
    quantity: report.quantity ?? '-',
    unit: report.unit || '',
    category: report.reason || '-',
    description: report.description || null,
    date: toIso(report.createdAt),
    reporter: report.reportedBy?.name || null,
    review: report.status || null,
    reviewedBy: report.reviewedBy || null,
    reviewedAt: report.reviewedAt || null,
    reviewNote: report.reviewNote || null,
  }));

  return [...lossRows, ...wasteRows].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

export function summarizeIncidents({ wasteRecords = [], lossReports = [], summary } = {}) {
  const pendingReview =
    summary?.PENDING ?? lossReports.filter((report) => report.status === 'PENDING').length;
  return { wasteCount: wasteRecords.length, lossCount: lossReports.length, pendingReview };
}

// Backend menolak review tanpa catatan saat status REJECTED; validasi di klien
// hanya untuk feedback cepat, aturan final tetap di server.
export function reviewNoteError(status, note) {
  if (status !== 'CONFIRMED' && status !== 'REJECTED') return 'Keputusan verifikasi tidak valid.';
  if (status === 'REJECTED' && !String(note || '').trim()) {
    return 'Catatan penolakan wajib diisi untuk menjelaskan alasan penolakan.';
  }
  return null;
}

export function findIncident(records, kind, id) {
  const list = kind === INCIDENT_KIND.LOSS ? records?.lossReports : records?.wasteRecords;
  return (list || []).find((row) => row.id === id) || null;
}
