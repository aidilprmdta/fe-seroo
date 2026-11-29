// closingExport.js — menentukan query laporan untuk ekspor dari sebuah ClosingRecord.
export function closingExportQuery(closing) {
  if (!closing || !closing.periodKey) return null;
  const type = closing.closingType || closing.type || 'DAILY';
  const isMonthly = type === 'MONTHLY';
  return {
    type,
    isMonthly,
    periodKey: closing.periodKey,
    // DAILY memakai periodKey YYYY-MM-DD; MONTHLY memakai YYYY-MM.
    filenameBase: `laporan-seroo-${closing.periodKey}`,
  };
}
