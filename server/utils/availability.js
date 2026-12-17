import { getTodayIST } from './date.js';

/**
 * Computes item availability from its active requests.
 * Priority:
 * 1. DISPUTED -> "Unavailable"
 * 2. BORROWED and overdue (today > endDate) -> "Overdue, not back yet"
 * 3. BORROWED or RETURN_SENT -> "Back after <endDate>"
 * 4. APPROVED covering today (startDate <= today <= endDate) -> "Booked till <endDate>"
 * 5. Otherwise -> "Free today"
 */
export function getAvailability(_item, activeRequests = [], today = getTodayIST()) {
  if (!Array.isArray(activeRequests) || activeRequests.length === 0) {
    return { state: 'FREE', label: 'Free today' };
  }

  const disputed = activeRequests.find((r) => r.status === 'DISPUTED');
  if (disputed) {
    return { state: 'UNAVAILABLE', label: 'Unavailable' };
  }

  const overdue = activeRequests.find(
    (r) => r.status === 'BORROWED' && today > r.endDate
  );
  if (overdue) {
    return { state: 'OVERDUE', label: 'Overdue, not back yet' };
  }

  const out = activeRequests.find(
    (r) => r.status === 'BORROWED' || r.status === 'RETURN_SENT'
  );
  if (out) {
    return { state: 'BORROWED', label: `Back after ${out.endDate}` };
  }

  const bookedToday = activeRequests.find(
    (r) => r.status === 'APPROVED' && r.startDate <= today && today <= r.endDate
  );
  if (bookedToday) {
    return { state: 'BOOKED', label: `Booked till ${bookedToday.endDate}` };
  }

  return { state: 'FREE', label: 'Free today' };
}
