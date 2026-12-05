import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Star, Clock, Truck } from 'lucide-react';
import { fetchRestaurant } from '../../services/restaurantService';
import FoodCard from '../../components/food/FoodCard';
import type { Food } from '../../types';

export default function RestaurantDetailPage() {
  const { id } = useParams<{ id: string }>();

  const { data: restaurant, isLoading, isError } = useQuery({
    queryKey: ['restaurant', id],
    queryFn: () => fetchRestaurant(id!),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return <p className="px-4 py-16 text-center text-sm text-neutral-500">Loading restaurant…</p>;
  }

  if (isError || !restaurant) {
    return <p className="px-4 py-16 text-center text-sm text-red-600">Unable to load this restaurant.</p>;
  }

  const foods = (restaurant as unknown as { foods?: Food[] }).foods ?? [];

  return (
    <section>
      <div className="aspect-[3/1] w-full overflow-hidden bg-neutral-100 dark:bg-neutral-900">
        {restaurant.coverImageUrl ? (
          <img src={restaurant.coverImageUrl} alt={restaurant.name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-neutral-400">{restaurant.name}</div>
        )}
      </div>

      <div className="mx-auto max-w-6xl px-4 py-6">
        <Link to="/restaurants" className="text-sm text-primary-600 hover:underline">
          ← Back to restaurants
        </Link>

        <h1 className="mt-2 text-2xl font-bold">{restaurant.name}</h1>
        <p className="mt-1 text-sm text-neutral-500">{restaurant.description}</p>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-neutral-500">
          <span className="flex items-center gap-1 text-amber-600">
            <Star className="h-4 w-4 fill-current" />
            {restaurant.rating.toFixed(1)}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="h-4 w-4" />
            {restaurant.deliveryTimeMin}–{restaurant.deliveryTimeMax} min
          </span>
          <span className="flex items-center gap-1">
            <Truck className="h-4 w-4" />
            KES {restaurant.deliveryFee} delivery
          </span>
          <span>{restaurant.location}</span>
        </div>

        <h2 className="mt-8 text-lg font-semibold">Menu</h2>
        {foods.length === 0 ? (
          <p className="mt-4 text-sm text-neutral-500">No menu items available right now.</p>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {foods.map((food) => (
              <FoodCard key={food.id} food={food} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
