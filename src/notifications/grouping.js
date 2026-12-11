// grouping.js — pengelompokan notifikasi per hari untuk panel daftar tablet
// (frame "Inbox & Notifikasi · Tablet": header HARI INI / KEMARIN / tanggal).
import { formatAuditDay } from "../audit/query.js";

export function groupByDay(items = []) {
  const groups = [];
  for (const item of items) {
    const day = formatAuditDay(item.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.items.push(item);
    else groups.push({ day, items: [item] });
  }
  return groups;
}
