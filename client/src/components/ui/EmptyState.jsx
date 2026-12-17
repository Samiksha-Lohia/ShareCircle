import { Link } from 'react-router-dom';
import Card from './Card.jsx';

export default function EmptyState({ message, actionLabel, actionTo }) {
  return (
    <Card className="p-8 text-center space-y-3">
      <p className="text-sm text-gray-600">{message}</p>
      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="inline-flex items-center px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          {actionLabel}
        </Link>
      )}
    </Card>
  );
}
