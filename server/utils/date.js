const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Returns the current calendar date in Asia/Kolkata as 'YYYY-MM-DD'.
 */
export function getTodayIST() {
  return toISTDateString(new Date());
}

/**
 * Converts a Date (or timestamp) to an 'YYYY-MM-DD' string in Asia/Kolkata.
 */
export function toISTDateString(date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(date));
}

/**
 * Validates that a string is a real 'YYYY-MM-DD' calendar date.
 */
export function isValidDateString(str) {
  if (typeof str !== 'string' || !DATE_REGEX.test(str)) {
    return false;
  }
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Computes inclusive calendar days between two valid 'YYYY-MM-DD' strings.
 */
export function getInclusiveDays(startDate, endDate) {
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  return Math.round((endMs - startMs) / 86400000) + 1;
}

/**
 * Returns true if a request is currently overdue (BORROWED and today > endDate).
 */
export function isRequestOverdue(reqDoc, today = getTodayIST()) {
  return reqDoc.status === 'BORROWED' && today > reqDoc.endDate;
}
