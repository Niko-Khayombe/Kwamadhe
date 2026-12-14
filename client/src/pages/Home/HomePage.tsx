import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, Clock3, ShieldCheck, Sparkles, Utensils, Bike, Leaf } from 'lucide-react';
import { fetchCategories } from '../../services/categoryService';
import { fetchRestaurants } from '../../services/restaurantService';
import { fetchFoods } from '../../services/foodService';
import SearchBar from '../../components/common/SearchBar';
import RestaurantCard from '../../components/restaurant/RestaurantCard';
import FoodCard from '../../components/food/FoodCard';

const categoryArt = [
  'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=500&q=80',
  'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500&q=80',
  'https://images.unsplash.com/photo-1547592180-85f173990554?w=500&q=80',
  'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=500&q=80',
  'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=500&q=80',
  'https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=500&q=80',
];

export default function HomePage() {
  const navigate = useNavigate();
  const { data: categories } = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });
  const { data: restaurants, isLoading: restaurantsLoading } = useQuery({
    queryKey: ['restaurants', 'popular'], queryFn: () => fetchRestaurants({ limit: 6 }),
  });
  const { data: foods, isLoading: foodsLoading } = useQuery({
    queryKey: ['foods', 'popular'], queryFn: () => fetchFoods({ limit: 8, sort: 'popularity' }),
  });

  function handleHeroSearch(value: string) {
    if (value.trim()) navigate(`/restaurants?search=${encodeURIComponent(value)}`);
    else navigate('/restaurants');
  }

  return (
    <div className="overflow-hidden">
      <section className="relative isolate bg-[#2c2119] text-white">
        <div className="absolute inset-0 -z-20 bg-[url('https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=2000&q=85')] bg-cover bg-center" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#21170f]/95 via-[#2b1c13]/80 to-[#2b1c13]/25" />
        <div className="kw-shell grid min-h-[570px] items-center gap-10 py-16 lg:grid-cols-[1.05fr_.95fr] lg:py-20">
          <div className="max-w-[590px]">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold tracking-wide text-[#f5d8ad] backdrop-blur">
              <Sparkles size={14} /> A little joy, served fresh
            </div>
            <p className="kw-eyebrow !text-[#e6b879]">Your table is waiting</p>
            <h1 className="mt-4 font-serif text-[3.4rem] font-bold leading-[.99] tracking-[-.055em] sm:text-6xl lg:text-[4.65rem]">Good food.<br/><span className="text-[#e7b879]">Great moments.</span></h1>
            <p className="mt-6 max-w-[470px] text-base leading-7 text-white/75 sm:text-lg">From your favourite local kitchens to your doorstep. Discover something delicious with KwaMadhe.</p>
            <div className="mt-8 max-w-[540px] rounded-2xl bg-white p-2 shadow-2xl shadow-black/25">
              <SearchBar placeholder="What are you craving today?" onSearch={handleHeroSearch} />
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-medium text-white/70">
              <span className="flex items-center gap-2"><Clock3 size={15} className="text-[#e7b879]"/> Freshly prepared</span>
              <span className="flex items-center gap-2"><Bike size={16} className="text-[#e7b879]"/> Delivered to you</span>
              <span className="flex items-center gap-2"><ShieldCheck size={15} className="text-[#e7b879]"/> Secure checkout</span>
            </div>
          </div>
          <div className="relative hidden h-[410px] lg:block">
            <div className="absolute right-3 top-2 h-[360px] w-[360px] overflow-hidden rounded-[46%_54%_50%_50%/48%_43%_57%_52%] border-[10px] border-white/10 shadow-2xl">
              <img src="https://images.unsplash.com/photo-1547592180-85f173990554?w=900&q=90" alt="A beautifully served meal" className="h-full w-full object-cover"/>
            </div>
            <div className="absolute bottom-0 left-2 rounded-2xl border border-white/15 bg-[#fffaf1] p-4 text-[#38271c] shadow-xl">
              <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f3e4cf] text-[#9c542d]"><Utensils size={20}/></span><span><strong className="block font-serif text-lg">Made with care</strong><span className="text-xs text-[#857568]">From local kitchens</span></span></div>
            </div>
          </div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-7 rounded-t-[50%] bg-[#fbf8f2]"/>
      </section>

      <section className="kw-shell py-12 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="kw-eyebrow">Find your flavour</p><h2 className="kw-section-title mt-2">What are you in the mood for?</h2></div>
          <span className="hidden items-center gap-2 text-sm text-[#8b7e70] sm:flex"><Leaf size={16}/> Something delicious is close</span>
        </div>
        {categories && categories.length > 0 ? (
          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {categories.map((category, index) => (
              <Link key={category.id} to={`/restaurants?category=${category.id}`} className="group overflow-hidden rounded-2xl border border-[#eee5d9] bg-white transition hover:-translate-y-1 hover:shadow-lg">
                <div className="aspect-[1.35] overflow-hidden bg-[#f0e5d6]">
                  <img src={categoryArt[index % 5]} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-110"/>
                </div>
                <div className="px-3 py-3 text-center text-sm font-bold text-[#514235] group-hover:text-[#a94f1c]">{category.name}</div>
              </Link>
            ))}
          </div>
        ) : <div className="mt-7 rounded-2xl border border-dashed border-[#e7d9c7] bg-white/60 p-7 text-center text-sm text-[#87796b]">Explore our restaurants and discover the menu.</div>}
      </section>

      <section className="bg-[#f2eadf] py-14 sm:py-16">
        <div className="kw-shell">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="kw-eyebrow">Handpicked for you</p><h2 className="kw-section-title mt-2">Restaurants worth staying in for.</h2><p className="mt-2 text-sm text-[#817568]">Discover kitchens serving up something special.</p></div>
            <Link to="/restaurants" className="inline-flex items-center gap-2 rounded-full border border-[#d9c8b2] px-5 py-2.5 text-sm font-bold text-[#75432a] transition hover:bg-white">All restaurants <ArrowUpRight size={16}/></Link>
          </div>
          {restaurantsLoading && <p className="mt-8 text-sm text-[#817568]">Finding delicious places…</p>}
          {restaurants && restaurants.items.length > 0 ? <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">{restaurants.items.map((restaurant) => <RestaurantCard key={restaurant.id} restaurant={restaurant}/>)}</div> : !restaurantsLoading && <div className="mt-8 rounded-2xl border border-dashed border-[#d9c8b2] bg-white/60 p-8 text-center"><p className="font-serif text-xl text-[#594532]">Good things are cooking.</p><p className="mt-2 text-sm text-[#897d70]">Our restaurant collection is being prepared. Check back soon.</p></div>}
        </div>
      </section>

      <section className="kw-shell py-14 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="kw-eyebrow">The crowd favourites</p><h2 className="kw-section-title mt-2">A few bites you'll love.</h2><p className="mt-2 text-sm text-[#817568]">Popular picks, ready when you are.</p></div>
          <Link to="/restaurants" className="inline-flex items-center gap-2 text-sm font-bold text-[#9b4d26] hover:gap-3">Explore the menu <ArrowRight size={17}/></Link>
        </div>
        {foodsLoading && <p className="mt-8 text-sm text-[#817568]">Loading the good stuff…</p>}
        {foods && foods.items.length > 0 ? <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">{foods.items.map((food) => <FoodCard key={food.id} food={food}/>)}</div> : !foodsLoading && <div className="mt-8 rounded-2xl border border-dashed border-[#e7d9c7] bg-white/60 p-8 text-center text-sm text-[#87796b]">Our featured dishes will appear here as soon as the menu is ready.</div>}
      </section>

      <section className="kw-shell pb-16">
        <div className="relative overflow-hidden rounded-[28px] bg-[#713b24] px-7 py-10 text-white sm:px-12 sm:py-12">
          <div className="absolute -right-12 -top-24 h-72 w-72 rounded-full border-[35px] border-white/5"/>
          <div className="relative flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div className="max-w-xl"><p className="kw-eyebrow !text-[#e9bd83]">Bring the good food home</p><h2 className="mt-3 font-serif text-3xl font-bold tracking-tight sm:text-4xl">Your next favourite meal is one click away.</h2><p className="mt-3 text-sm leading-6 text-white/70">Browse local restaurants, choose what you're craving, and let us take care of the rest.</p></div>
            <Link to="/restaurants" className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#f1d2a5] px-6 py-3 text-sm font-extrabold text-[#4b2a1b] transition hover:bg-white">Explore restaurants <ArrowRight size={17}/></Link>
          </div>
        </div>
      </section>
    </div>
  );
}
