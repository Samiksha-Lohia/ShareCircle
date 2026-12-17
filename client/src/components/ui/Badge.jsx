import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  PackageCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';

const TONES = {
  amber: 'bg-amber-50 text-amber-900 border-amber-200',
  blue: 'bg-sky-50 text-sky-900 border-sky-200',
  purple: 'bg-violet-50 text-violet-900 border-violet-200',
  green: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  red: 'bg-red-50 text-red-900 border-red-200',
  teal: 'bg-primary-soft text-primary border-teal-200',
  gray: 'bg-stone-100 text-stone-700 border-stone-300',
};

const TONE_ICONS = {
  amber: Clock,
  blue: CalendarClock,
  purple: PackageCheck,
  green: CheckCircle2,
  red: AlertTriangle,
  teal: Sparkles,
  gray: Ban,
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

export default function Badge({
  tone = 'gray',
  icon: CustomIcon,
  showIcon = true,
  className = '',
  children,
}) {
  const Icon =
    CustomIcon ||
    (tone === 'gray' && typeof children === 'string' && children.includes('REJECTED')
      ? XCircle
      : TONE_ICONS[tone] || Clock);

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium shrink-0 ${TONES[tone] || TONES.gray} ${className}`}
    >
      {showIcon && <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      <span>{children}</span>
    </span>
  );
}
