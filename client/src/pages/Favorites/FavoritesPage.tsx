import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useFavorites } from '../../hooks/useFavorites';
import FoodCard from '../../components/food/FoodCard';

export default function FavoritesPage() {
  const { user } = useAuth();
  const { favorites, isLoading } = useFavorites();

  if (!user) {
    return (
      <section className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-xl font-semibold">Your favourite dishes</h1>
        <p className="mt-2 text-sm text-neutral-500">Log in to save your favourite KwaMadhe dishes.</p>
        <Link to="/login" className="mt-4 inline-block rounded-lg bg-primary-600 px-5 py-2 text-sm font-semibold text-white">
          Log in
        </Link>
      </section>
    );
  }

  if (isLoading) {
    return <p className="px-4 py-16 text-center text-sm text-neutral-500">Loading favorites…</p>;
  }

  const foodFavorites = favorites.filter((f) => f.type === 'FOOD' && f.food);

  if (foodFavorites.length === 0) {
    return (
      <section className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-xl font-semibold">No favorites yet</h1>
        <p className="mt-2 text-sm text-neutral-500">Tap the heart on any dish to save it here.</p>
        <Link to="/" className="mt-4 inline-block rounded-lg bg-primary-600 px-5 py-2 text-sm font-semibold text-white">
          Explore our menu
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-2xl font-bold">Your favourite dishes</h1>

      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {foodFavorites.map((fav) => <FoodCard key={fav.id} food={fav.food!} />)}
      </div>
    </section>
  );
}
