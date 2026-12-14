import { Link, useNavigate } from 'react-router-dom';
import { Star, Clock3, Bike, Heart, ArrowUpRight } from 'lucide-react';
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
    e.stopPropagation();
    if (!user) {
      navigate('/login', { state: { from: { pathname: `/restaurants/${restaurant.id}` } } });
      return;
    }
    toggle('RESTAURANT', restaurant.id);
  }

  return (
    <Link to={`/restaurants/${restaurant.id}`} className="group overflow-hidden rounded-[22px] border border-[#e9dfd2] bg-[#fffdfa] shadow-[0_8px_26px_rgba(62,42,22,.04)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(62,42,22,.12)]">
      <div className="relative aspect-[1.85] overflow-hidden bg-[#eadfce]">
        {restaurant.coverImageUrl ? <img src={restaurant.coverImageUrl} alt={restaurant.name} className="h-full w-full object-cover transition duration-700 group-hover:scale-105"/> : <div className="flex h-full items-center justify-center font-serif text-xl text-[#927a61]">{restaurant.name}</div>}
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/5"/>
        <button onClick={handleToggleFavorite} aria-label="Toggle favorite" className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#8b7867] shadow-md transition hover:text-red-500">
          <Heart className={`h-4 w-4 ${isFavorited ? 'fill-red-500 text-red-500' : ''}`}/>
        </button>
        <span className="absolute bottom-3 left-4 rounded-full border border-white/25 bg-black/35 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur">{restaurant.cuisineType}</span>
      </div>
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-serif text-xl font-bold tracking-tight text-[#382b21] transition group-hover:text-[#a94f1c]">{restaurant.name}</h3>
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#fbf1df] px-2.5 py-1 text-xs font-extrabold text-[#9a642b]"><Star size={13} className="fill-current"/>{restaurant.rating.toFixed(1)}</span>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#817568]">
          <span className="flex items-center gap-1.5"><Clock3 size={14} className="text-[#b17848]"/>{restaurant.deliveryTimeMin}–{restaurant.deliveryTimeMax} min</span>
          <span className="flex items-center gap-1.5"><Bike size={15} className="text-[#b17848]"/>KES {restaurant.deliveryFee} delivery</span>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-[#f0e8de] pt-3 text-xs font-bold text-[#9a4d28]">
          <span>Explore menu</span><ArrowUpRight size={16} className="transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5"/>
        </div>
      </div>
    </Link>
  );
}
