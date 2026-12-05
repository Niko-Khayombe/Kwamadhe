import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { createReview } from '../../services/reviewService';

interface ReviewFormProps {
  orderItemId: string;
  foodName: string;
  onDone: () => void;
}

export default function ReviewForm({ orderItemId, foodName, onDone }: ReviewFormProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => createReview(orderItemId, rating, comment || undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      onDone();
    },
  });

  return (
    <div className="rounded-lg border border-neutral-200 p-3 text-sm dark:border-neutral-800">
      <p className="font-medium">Rate {foodName}</p>
      <div className="mt-2 flex gap-1">
        {[1, 2, 3, 4, 5].map((value) => (
          <button key={value} onClick={() => setRating(value)} aria-label={`${value} stars`}>
            <Star className={`h-5 w-5 ${value <= rating ? 'fill-amber-500 text-amber-500' : 'text-neutral-300'}`} />
          </button>
        ))}
      </div>
      <textarea
        placeholder="Share your thoughts (optional)"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={2}
        className="mt-2 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
      />
      <button
        onClick={() => mutation.mutate()}
        disabled={mutation.isPending}
        className="mt-2 rounded-lg bg-primary-600 px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
      >
        {mutation.isPending ? 'Submitting…' : 'Submit review'}
      </button>
      {mutation.isError && <p className="mt-1 text-xs text-red-600">Unable to submit your review.</p>}
    </div>
  );
}
