import { Link, useNavigate } from 'react-router-dom';
import { Star, Clock, Truck, Heart } from 'lucide-react';
import type { Restaurant } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useFavorites } from '../../hooks/useFavorites';

export default function RestaurantCard({ restaurant }: { restaurant: Restaurant }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { findFavorite, toggle } = useFavorites();

  const isFavorited = Boolean(findFavorite('RESTAURANT', restaurant.id));

  function handleToggleFavorite(e: React.MouseEvent) {
    e.preventDefault();
    if (!user) {
      navigate('/login', { state: { from: { pathname: `/restaurants/${restaurant.id}` } } });
      return;
    }
    toggle('RESTAURANT', restaurant.id);
  }

  return (
    <Link
      to={`/restaurants/${restaurant.id}`}
      className="group overflow-hidden rounded-2xl border border-neutral-200 transition hover:shadow-lg dark:border-neutral-800"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-neutral-100 dark:bg-neutral-900">
        {restaurant.coverImageUrl ? (
          <img
            src={restaurant.coverImageUrl}
            alt={restaurant.name}
            className="h-full w-full object-cover transition group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-neutral-400">
            {restaurant.name}
          </div>
        )}
        <button
          onClick={handleToggleFavorite}
          aria-label="Toggle favorite"
          className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 shadow dark:bg-neutral-900/90"
        >
          <Heart className={`h-4 w-4 ${isFavorited ? 'fill-red-500 text-red-500' : 'text-neutral-500'}`} />
        </button>
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">{restaurant.name}</h3>
          <span className="flex items-center gap-1 text-sm text-amber-600">
            <Star className="h-4 w-4 fill-current" />
            {restaurant.rating.toFixed(1)}
          </span>
        </div>
        <p className="mt-1 text-sm text-neutral-500">{restaurant.cuisineType}</p>
        <div className="mt-3 flex items-center gap-4 text-xs text-neutral-500">
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {restaurant.deliveryTimeMin}–{restaurant.deliveryTimeMax} min
          </span>
          <span className="flex items-center gap-1">
            <Truck className="h-3.5 w-3.5" />
            KES {restaurant.deliveryFee}
          </span>
        </div>
      </div>
    </Link>
  );
}
