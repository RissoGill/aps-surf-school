export const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function monthNumber(value: string | null): number {
  const normalized = (value || '').trim().toLowerCase();
  const numeric = Number(normalized);
  if (Number.isInteger(numeric) && numeric >= 1 && numeric <= 12) return numeric;
  return months.findIndex(month => month.toLowerCase() === normalized) + 1;
}

export const canCreate = (role: string | null) => role === 'admin' || role === 'super_admin';
export const paymentYear = (season: number, month: number) => month >= 9 ? season : season + 1;
export const allowedMonth = (level: string | null, month: number) =>
  level?.trim().toLowerCase() !== 'learning' || (month !== 7 && month !== 8);
export const samePlan = (a: string | null, b: string | null) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();