import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchRestaurants } from '../../services/restaurantService';
import SearchBar from '../../components/common/SearchBar';
import RestaurantCard from '../../components/restaurant/RestaurantCard';

export default function RestaurantsPage() {
  const [search, setSearch] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['restaurants', search],
    queryFn: () => fetchRestaurants({ search: search || undefined, limit: 24 }),
  });

  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-2xl font-bold">Restaurants</h1>
      <p className="mt-1 text-sm text-neutral-500">Find your next meal from restaurants near you.</p>

      <div className="mt-6 max-w-md">
        <SearchBar placeholder="Search restaurants…" onSearch={setSearch} />
      </div>

      {isLoading && <p className="mt-10 text-center text-sm text-neutral-500">Loading restaurants…</p>}
      {isError && <p className="mt-10 text-center text-sm text-red-600">Unable to load restaurants. Please try again.</p>}

      {data && data.items.length === 0 && (
        <p className="mt-10 text-center text-sm text-neutral-500">No restaurants found.</p>
      )}

      {data && data.items.length > 0 && (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((restaurant) => (
            <RestaurantCard key={restaurant.id} restaurant={restaurant} />
          ))}
        </div>
      )}
    </section>
  );
}
