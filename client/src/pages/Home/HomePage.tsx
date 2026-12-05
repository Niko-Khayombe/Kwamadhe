import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchCategories } from '../../services/categoryService';
import { fetchRestaurants } from '../../services/restaurantService';
import { fetchFoods } from '../../services/foodService';
import SearchBar from '../../components/common/SearchBar';
import RestaurantCard from '../../components/restaurant/RestaurantCard';
import FoodCard from '../../components/food/FoodCard';

export default function HomePage() {
  const navigate = useNavigate();

  const { data: categories } = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });
  const { data: restaurants } = useQuery({
    queryKey: ['restaurants', 'popular'],
    queryFn: () => fetchRestaurants({ limit: 6 }),
  });
  const { data: foods } = useQuery({
    queryKey: ['foods', 'popular'],
    queryFn: () => fetchFoods({ limit: 8, sort: 'popularity' }),
  });

  function handleHeroSearch(value: string) {
    if (value.trim()) {
      navigate(`/restaurants?search=${encodeURIComponent(value)}`);
    }
  }

  return (
    <div>
      <section className="bg-gradient-to-b from-primary-50 to-white px-4 py-16 text-center dark:from-neutral-900 dark:to-neutral-950">
        <h1 className="text-3xl font-bold tracking-tight text-neutral-900 sm:text-5xl dark:text-white">
          Delicious food delivered to your doorstep.
        </h1>
        <p className="mt-3 text-neutral-500">Order from KwaMadhe's best restaurants, right in Kenya.</p>
        <div className="mx-auto mt-6 max-w-md">
          <SearchBar placeholder="Search for food or restaurants…" onSearch={handleHeroSearch} />
        </div>
        <Link
          to="/restaurants"
          className="mt-6 inline-block rounded-full bg-primary-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-700"
        >
          Browse restaurants
        </Link>
      </section>

      {categories && categories.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-10">
          <h2 className="text-lg font-semibold">Categories</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {categories.map((category) => (
              <Link
                key={category.id}
                to={`/restaurants?category=${category.id}`}
                className="rounded-full border border-neutral-200 px-4 py-2 text-sm font-medium text-neutral-700 transition hover:border-primary-500 hover:text-primary-600 dark:border-neutral-700 dark:text-neutral-200"
              >
                {category.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {restaurants && restaurants.items.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-10">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Popular Restaurants</h2>
            <Link to="/restaurants" className="text-sm text-primary-600 hover:underline">
              View all
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {restaurants.items.map((restaurant) => (
              <RestaurantCard key={restaurant.id} restaurant={restaurant} />
            ))}
          </div>
        </section>
      )}

      {foods && foods.items.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-10">
          <h2 className="text-lg font-semibold">Popular Food</h2>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {foods.items.map((food) => (
              <FoodCard key={food.id} food={food} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
