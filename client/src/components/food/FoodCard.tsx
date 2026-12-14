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
    <article className="group overflow-hidden rounded-[20px] border border-[#eee5d9] bg-[#fffdfa] shadow-[0_8px_26px_rgba(62,42,22,.035)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_38px_rgba(62,42,22,.10)]">
      <div className="relative">
        <Link to={`/food/${food.id}`} className="block aspect-[1.22] w-full overflow-hidden bg-[#f0e7dc]">
          {food.imageUrl ? <img src={food.imageUrl} alt={food.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105"/> : <div className="flex h-full items-center justify-center text-sm text-[#9b8c7b]">{food.name}</div>}
        </Link>
        <button onClick={handleToggleFavorite} aria-label="Toggle favorite" className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#8b7867] shadow-md backdrop-blur transition hover:text-red-500">
          <Heart className={`h-4 w-4 ${isFavorited ? 'fill-red-500 text-red-500' : ''}`}/>
        </button>
        {!food.isAvailable && <span className="absolute bottom-3 left-3 rounded-full bg-[#3b3028]/85 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">Sold out</span>}
      </div>
      <div className="p-3.5 sm:p-4">
        <Link to={`/food/${food.id}`}><h3 className="line-clamp-1 font-serif text-base font-bold text-[#382b21] transition group-hover:text-[#a94f1c] sm:text-lg">{food.name}</h3></Link>
        <p className="mt-1.5 line-clamp-2 min-h-8 text-xs leading-5 text-[#8b8074]">{food.description}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-xs font-bold text-[#a36b32]"><Star className="h-3.5 w-3.5 fill-current"/>{food.rating.toFixed(1)}</span>
          <span className="text-sm font-extrabold text-[#8d4827] sm:text-base">KES {food.price.toLocaleString()}</span>
        </div>
        <button onClick={handleAddToCart} disabled={!food.isAvailable || addItem.isPending} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#713b24] py-2.5 text-xs font-bold text-white transition hover:bg-[#542817] disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm">
          <Plus size={15}/>{food.isAvailable ? 'Add to bag' : 'Unavailable'}
        </button>
      </div>
    </article>
  );
}
