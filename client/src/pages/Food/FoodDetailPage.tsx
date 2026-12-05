import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Star, Clock, Heart } from 'lucide-react';
import { fetchFood } from '../../services/foodService';
import { fetchReviewsForFood } from '../../services/reviewService';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../hooks/useCart';
import { useFavorites } from '../../hooks/useFavorites';

export default function FoodDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { findFavorite, toggle } = useFavorites();

  const { data: food, isLoading, isError } = useQuery({
    queryKey: ['food', id],
    queryFn: () => fetchFood(id!),
    enabled: Boolean(id),
  });

  const { data: reviews } = useQuery({
    queryKey: ['reviews', 'food', id],
    queryFn: () => fetchReviewsForFood(id!),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return <p className="px-4 py-16 text-center text-sm text-neutral-500">Loading…</p>;
  }

  if (isError || !food) {
    return <p className="px-4 py-16 text-center text-sm text-red-600">Unable to load this item.</p>;
  }

  const isFavorited = Boolean(findFavorite('FOOD', food.id));

  function requireLogin() {
    navigate('/login', { state: { from: { pathname: `/food/${id}` } } });
  }

  function handleAddToCart() {
    if (!user) return requireLogin();
    addItem.mutate({ foodId: food!.id });
  }

  function handleToggleFavorite() {
    if (!user) return requireLogin();
    toggle('FOOD', food!.id);
  }

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <Link to="/restaurants" className="text-sm text-primary-600 hover:underline">
        ← Back to restaurants
      </Link>

      <div className="mt-4 grid gap-8 sm:grid-cols-2">
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-neutral-100 dark:bg-neutral-900">
          {food.imageUrl ? (
            <img src={food.imageUrl} alt={food.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-neutral-400">{food.name}</div>
          )}
          <button
            onClick={handleToggleFavorite}
            aria-label="Toggle favorite"
            className="absolute right-3 top-3 rounded-full bg-white/90 p-2 shadow dark:bg-neutral-900/90"
          >
            <Heart className={`h-5 w-5 ${isFavorited ? 'fill-red-500 text-red-500' : 'text-neutral-500'}`} />
          </button>
        </div>

        <div>
          <h1 className="text-2xl font-bold">{food.name}</h1>
          <p className="mt-2 text-sm text-neutral-500">{food.description}</p>

          <div className="mt-4 flex items-center gap-4 text-sm text-neutral-500">
            <span className="flex items-center gap-1 text-amber-600">
              <Star className="h-4 w-4 fill-current" />
              {food.rating.toFixed(1)} {reviews && `(${reviews.length})`}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {food.preparationTime} min
            </span>
          </div>

          <p className="mt-4 text-2xl font-bold text-primary-600">KES {food.price.toLocaleString()}</p>

          <button
            onClick={handleAddToCart}
            disabled={!food.isAvailable || addItem.isPending}
            className="mt-6 w-full rounded-lg bg-primary-600 py-3 text-sm font-semibold text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {!food.isAvailable ? 'Currently unavailable' : addItem.isPending ? 'Adding…' : 'Add to cart'}
          </button>
          {addItem.isError && (
            <p className="mt-2 text-xs text-red-600">
              {(addItem.error as { response?: { data?: { message?: string } } })?.response?.data?.message ??
                'Unable to add this item to your cart.'}
            </p>
          )}
        </div>
      </div>

      <h2 className="mt-10 text-lg font-semibold">Reviews</h2>
      {!reviews || reviews.length === 0 ? (
        <p className="mt-2 text-sm text-neutral-500">No reviews yet.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {reviews.map((review) => (
            <li key={review.id} className="border-b border-neutral-200 pb-4 text-sm dark:border-neutral-800">
              <div className="flex items-center justify-between">
                <span className="font-medium">
                  {review.user.firstName} {review.user.lastName.charAt(0)}.
                </span>
                <span className="flex items-center gap-1 text-amber-600">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  {review.rating}
                </span>
              </div>
              {review.comment && <p className="mt-1 text-neutral-600 dark:text-neutral-300">{review.comment}</p>}
              <p className="mt-1 text-xs text-neutral-400">{new Date(review.createdAt).toLocaleDateString()}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
