import { useQuery } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { fetchAdminReviews } from '../../services/adminService';

export default function AdminReviewsPage() {
  const { data: reviews, isLoading } = useQuery({ queryKey: ['admin', 'reviews'], queryFn: fetchAdminReviews });

  return (
    <div>
      <h1 className="text-2xl font-bold">Reviews</h1>
      {isLoading ? (
        <p className="mt-6 text-sm text-neutral-500">Loading reviews…</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {reviews?.map((review) => (
            <li key={review.id} className="rounded-lg border border-neutral-200 p-3 text-sm dark:border-neutral-800">
              <div className="flex items-center justify-between">
                <span className="font-medium">{review.food.name}</span>
                <span className="flex items-center gap-1 text-amber-600">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  {review.rating}
                </span>
              </div>
              <p className="mt-1 text-xs text-neutral-500">
                {review.user.firstName} {review.user.lastName} — {new Date(review.createdAt).toLocaleDateString()}
              </p>
              {review.comment && <p className="mt-1 text-neutral-600 dark:text-neutral-300">{review.comment}</p>}
            </li>
          ))}
          {reviews?.length === 0 && <p className="text-sm text-neutral-500">No reviews yet.</p>}
        </ul>
      )}
    </div>
  );
}
