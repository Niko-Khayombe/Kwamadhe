import { Link, useNavigate } from 'react-router-dom';
import { Star, Plus, Heart } from 'lucide-react';
import type { Food } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../hooks/useCart';
import { useFavorites } from '../../hooks/useFavorites';

export default function FoodCard({ food }: { food: Food }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { findFavorite, toggle } = useFavorites();

  const isFavorited = Boolean(findFavorite('FOOD', food.id));

  function requireLogin() {
    navigate('/login', { state: { from: { pathname: `/food/${food.id}` } } });
  }

  function handleAddToCart() {
    if (!user) return requireLogin();
    addItem.mutate({ foodId: food.id });
  }

  function handleToggleFavorite() {
    if (!user) return requireLogin();
    toggle('FOOD', food.id);
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800">
      <div className="relative">
        <Link to={`/food/${food.id}`} className="block aspect-square w-full overflow-hidden bg-neutral-100 dark:bg-neutral-900">
          {food.imageUrl ? (
            <img src={food.imageUrl} alt={food.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-neutral-400">{food.name}</div>
          )}
        </Link>
        <button
          onClick={handleToggleFavorite}
          aria-label="Toggle favorite"
          className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 shadow dark:bg-neutral-900/90"
        >
          <Heart className={`h-4 w-4 ${isFavorited ? 'fill-red-500 text-red-500' : 'text-neutral-500'}`} />
        </button>
      </div>
      <div className="p-3">
        <Link to={`/food/${food.id}`}>
          <h3 className="line-clamp-1 font-medium">{food.name}</h3>
        </Link>
        <p className="mt-0.5 line-clamp-2 text-xs text-neutral-500">{food.description}</p>
        <div className="mt-2 flex items-center justify-between">
          <span className="flex items-center gap-1 text-xs text-amber-600">
            <Star className="h-3.5 w-3.5 fill-current" />
            {food.rating.toFixed(1)}
          </span>
          <span className="font-semibold text-primary-600">KES {food.price.toLocaleString()}</span>
        </div>
        <button
          onClick={handleAddToCart}
          disabled={!food.isAvailable || addItem.isPending}
          className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg bg-primary-600 py-2 text-sm font-medium text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
          {food.isAvailable ? 'Add to cart' : 'Unavailable'}
        </button>
      </div>
    </div>
  );
}
