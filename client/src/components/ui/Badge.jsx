const TONES = {
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  blue: 'bg-blue-50 text-blue-800 border-blue-200',
  purple: 'bg-purple-50 text-purple-800 border-purple-200',
  green: 'bg-green-50 text-green-800 border-green-200',
  red: 'bg-red-50 text-red-800 border-red-200',
  gray: 'bg-gray-100 text-gray-700 border-gray-300',
};

export function getStatusTone(status, isOverdue = false) {
  if (isOverdue || status === 'DISPUTED') return 'red';
  switch (status) {
    case 'PENDING':
    case 'WAITING':
      return 'amber';
    case 'APPROVED':
    case 'OFFERED':
      return 'blue';
    case 'BORROWED':
    case 'RETURN_SENT':
      return 'purple';
    case 'COMPLETED':
    case 'ACCEPTED':
      return 'green';
    case 'REJECTED':
    case 'CANCELLED':
    case 'EXPIRED':
    case 'LEFT':
    default:
      return 'gray';
  }
}

export function getAvailabilityTone(state) {
  switch (state) {
    case 'FREE':
      return 'green';
    case 'BOOKED':
      return 'amber';
    case 'BORROWED':
      return 'purple';
    case 'OVERDUE':
    case 'UNAVAILABLE':
      return 'red';
    default:
      return 'gray';
  }
}

export default function Badge({ tone = 'gray', className = '', children }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-medium shrink-0 ${TONES[tone] || TONES.gray} ${className}`}
    >
      {children}
    </span>
  );
}
