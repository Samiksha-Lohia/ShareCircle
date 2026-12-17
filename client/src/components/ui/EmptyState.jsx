import { Link } from 'react-router-dom';
import { Inbox } from 'lucide-react';
import Card from './Card.jsx';

export default function EmptyState({
  icon: Icon = Inbox,
  message,
  actionLabel,
  actionTo,
}) {
  return (
    <Card className="p-8 text-center space-y-3">
      <div className="w-11 h-11 rounded-full bg-stone-100 text-muted mx-auto flex items-center justify-center">
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>
      <p className="text-sm text-muted max-w-md mx-auto">{message}</p>
      {actionLabel && actionTo && (
        <div>
          <Link
            to={actionTo}
            className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] rounded-full bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            {actionLabel}
          </Link>
        </div>
      )}
    </Card>
  );
}
