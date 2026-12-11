// calendar.js — aritmetika kalender untuk DateField (tanpa dependency).
export const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export function pad2(value) {
  return String(value).padStart(2, '0');
}

export function toDateKey(year, month, day) {
  return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

export function parseDateKey(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]) - 1,
    day: Number(match[3]),
  };
}

// Sel kosong di depan agar tanggal 1 jatuh di kolom hari yang benar (Senin = 0);
// array selalu kelipatan 7 supaya grid rapi.
export function buildMonthCells(year, month) {
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: firstWeekday }, () => null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function monthKeyOf(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

// Cakupan hari untuk review closing bulanan: bulan penuh untuk bulan lampau,
// sampai hari ini untuk bulan berjalan, dan 0 untuk bulan depan.
export function monthlyClosingStats({ closings = [], monthKey, today = new Date() }) {
  const key = String(monthKey || '');
  if (!/^\d{4}-\d{2}$/.test(key)) return { days: 0, closedDays: 0, openDays: 0 };
  const [year, month] = key.split('-').map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  const nowKey = monthKeyOf(today);
  const days = key > nowKey ? 0 : key === nowKey ? today.getDate() : lastDay;
  const closedDays = closings.filter(
    (record) =>
      record?.closingType === 'DAILY' &&
      record?.status === 'CLOSED' &&
      String(record?.periodKey || '').startsWith(key),
  ).length;
  return {
    days,
    closedDays: Math.min(closedDays, days),
    openDays: Math.max(0, days - closedDays),
  };
}
