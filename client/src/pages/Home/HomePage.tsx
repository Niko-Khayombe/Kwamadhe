import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Clock3, MapPin, ShieldCheck, Sparkles, Bike, ChefHat, Leaf } from 'lucide-react';
import { fetchCategories } from '../../services/categoryService';
import { fetchRestaurants } from '../../services/restaurantService';
import { fetchFoods } from '../../services/foodService';
import SearchBar from '../../components/common/SearchBar';
import FoodCard from '../../components/food/FoodCard';

const cloudinaryImage = (publicId: string) => `https://res.cloudinary.com/fqoj6v2t/image/upload/f_auto,q_auto/${publicId}`;

const categoryArt: Record<string, string> = {
  'Main Meals': cloudinaryImage('kwamadhe/menu/half-chicken-ugali'),
  'Kenyan Classics': cloudinaryImage('kwamadhe/menu/ugali-sukuma-wiki'),
  'Grills': cloudinaryImage('kwamadhe/menu/nyama-choma-platter'),
  'Burgers': cloudinaryImage('kwamadhe/menu/beef-burger'),
  'Sides': cloudinaryImage('kwamadhe/menu/quarter-chicken-chips'),
  'Desserts': cloudinaryImage('kwamadhe/menu/chocolate-cake-slice'),
  'Drinks': cloudinaryImage('kwamadhe/menu/fresh-passion-juice'),
  'Pizza': cloudinaryImage('kwamadhe/menu/margherita-pizza'),
  'Chicken': cloudinaryImage('kwamadhe/menu/quarter-chicken-chips'),
  'African': cloudinaryImage('kwamadhe/menu/nyama-choma-platter'),
  'Chinese': cloudinaryImage('kwamadhe/menu/beef-fried-rice'),
  'Indian': cloudinaryImage('kwamadhe/menu/chicken-tikka-masala'),
};

export default function HomePage() {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('');
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });
  const { data: restaurants } = useQuery({
    queryKey: ['restaurant', 'kwa-madhe-kitchen'],
    queryFn: () => fetchRestaurants({ search: 'KwaMadhe Kitchen', limit: 1 }),
  });
  const restaurant = restaurants?.items[0];
  const { data: foods, isLoading: foodsLoading, isError: foodsError } = useQuery({
    queryKey: ['menu', restaurant?.id, search, activeCategory],
    enabled: Boolean(restaurant?.id),
    queryFn: async () => {
      const result = await fetchFoods({
        restaurantId: restaurant!.id,
        search: search || undefined,
        categoryId: activeCategory || undefined,
        limit: 24,
        sort: 'popularity',
      });
      return result.items;
    },
  });

  function showMenu() {
    document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="overflow-hidden">
      <section className="relative isolate bg-[#2c2119] text-white">
        <div className="absolute inset-0 -z-20 bg-cover bg-center" style={{ backgroundImage: `url(${cloudinaryImage('kwamadhe/hero/kwamadhe-home-hero')})` }} />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#21170f]/95 via-[#2b1c13]/80 to-[#2b1c13]/25" />
        <div className="kw-shell grid min-h-[560px] items-center gap-10 py-16 lg:grid-cols-[1.05fr_.95fr] lg:py-20">
          <div className="max-w-[590px]">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold tracking-wide text-[#f5d8ad] backdrop-blur">
              <Sparkles size={14} /> Fresh from our kitchen
            </div>
            <p className="kw-eyebrow !text-[#e6b879]">Welcome to KwaMadhe Kitchen</p>
            <h1 className="mt-4 font-serif text-[3.35rem] font-bold leading-[.99] tracking-[-.055em] sm:text-6xl lg:text-[4.6rem]">A little taste<br/><span className="text-[#e7b879]">of happiness.</span></h1>
            <p className="mt-6 max-w-[470px] text-base leading-7 text-white/75 sm:text-lg">Comforting Kenyan favourites, freshly prepared with love. Choose your meal, make it yours, and let us bring the good food to you.</p>
            <div className="mt-8 max-w-[540px] rounded-2xl bg-white p-2 shadow-2xl shadow-black/25">
              <SearchBar placeholder="Search our menu — nyama choma, pilau…" onSearch={setSearch} />
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-medium text-white/70">
              <span className="flex items-center gap-2"><Clock3 size={15} className="text-[#e7b879]"/> Freshly prepared</span>
              <span className="flex items-center gap-2"><Bike size={16} className="text-[#e7b879]"/> Delivery available</span>
              <span className="flex items-center gap-2"><ShieldCheck size={15} className="text-[#e7b879]"/> Secure M-Pesa checkout</span>
            </div>
            <button onClick={showMenu} className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#e7b879] px-6 py-3 text-sm font-extrabold text-[#38271c] transition hover:bg-white">Explore our menu <ArrowRight size={17}/></button>
          </div>
          <div className="relative hidden h-[410px] lg:block">
            <div className="absolute right-3 top-2 h-[360px] w-[360px] overflow-hidden rounded-[46%_54%_50%_50%/48%_43%_57%_52%] border-[10px] border-white/10 shadow-2xl">
              <img src={cloudinaryImage('kwamadhe/restaurant/kwamadhe-restaurant-story')} alt="A freshly prepared meal at KwaMadhe Kitchen" className="h-full w-full object-cover"/>
            </div>
            <div className="absolute bottom-0 left-2 rounded-2xl border border-white/15 bg-[#fffaf1] p-4 text-[#38271c] shadow-xl">
              <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f3e4cf] text-[#9c542d]"><ChefHat size={20}/></span><span><strong className="block font-serif text-lg">Made with care</strong><span className="text-xs text-[#857568]">One kitchen. Lots of flavour.</span></span></div>
            </div>
          </div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-7 rounded-t-[50%] bg-[#fbf8f2]"/>
      </section>

      <section className="kw-shell py-12 sm:py-16">
        <div className="grid gap-5 rounded-[26px] border border-[#eee2d2] bg-[#fffdfa] p-6 shadow-sm sm:grid-cols-[1.2fr_.8fr] sm:items-center sm:p-9">
          <div>
            <p className="kw-eyebrow">One kitchen, made for you</p>
            <h2 className="kw-section-title mt-2">Welcome to our table.</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#817568]">{restaurant?.description || 'KwaMadhe Kitchen brings you satisfying meals, familiar flavours and freshly prepared favourites.'}</p>
            <p className="mt-4 flex items-center gap-2 text-xs font-semibold text-[#8b6749]"><MapPin size={15}/>{restaurant?.location || 'Nairobi, Kenya'} <span className="mx-1 text-[#d4c5b4]">•</span><Clock3 size={14}/>{restaurant ? `${restaurant.deliveryTimeMin}–${restaurant.deliveryTimeMax} min` : 'Freshly prepared daily'}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#f6eee3] p-4"><ChefHat className="text-[#a45a31]" size={21}/><strong className="mt-3 block font-serif text-lg text-[#4c3425]">Made fresh</strong><p className="mt-1 text-xs leading-5 text-[#89796a]">Prepared when you order.</p></div>
            <div className="rounded-2xl bg-[#f6eee3] p-4"><Leaf className="text-[#a45a31]" size={21}/><strong className="mt-3 block font-serif text-lg text-[#4c3425]">Local flavour</strong><p className="mt-1 text-xs leading-5 text-[#89796a]">Familiar favourites, our way.</p></div>
          </div>
        </div>
      </section>

      <section id="menu" className="scroll-mt-24 bg-[#f2eadf] py-14 sm:py-16">
        <div className="kw-shell">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="kw-eyebrow">Fresh from the kitchen</p><h2 className="kw-section-title mt-2">Our menu</h2><p className="mt-2 text-sm text-[#817568]">Find something you'll love, made fresh just for you.</p></div>
            <span className="rounded-full bg-white/75 px-4 py-2 text-xs font-bold text-[#8b6749]">KES · Kenyan Shillings</span>
          </div>
          {categories.length > 0 && <div className="mt-7 flex gap-3 overflow-x-auto pb-2">
            <button onClick={() => setActiveCategory('')} className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-bold transition ${!activeCategory ? 'bg-[#713b24] text-white' : 'border border-[#ddcdb9] bg-white text-[#6f5b49] hover:bg-[#fbf6ef]'}`}>All dishes</button>
            {categories.map((category) => <button key={category.id} onClick={() => setActiveCategory(category.id)} className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-bold transition ${activeCategory === category.id ? 'bg-[#713b24] text-white' : 'border border-[#ddcdb9] bg-white text-[#6f5b49] hover:bg-[#fbf6ef]'}`}>{category.name}</button>)}
          </div>}
          {categories.length > 0 && <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-7">
            {categories.slice(0, 7).map((category) => <button key={category.id} onClick={() => setActiveCategory(category.id)} className="group overflow-hidden rounded-2xl border border-[#e7dac8] bg-white text-left transition hover:-translate-y-1 hover:shadow-md">
              <img src={category.imageUrl || categoryArt[category.name] || categoryArt['Main Meals']} alt="" className="aspect-[1.35] w-full object-cover transition duration-500 group-hover:scale-105"/>
              <span className="block truncate px-2 py-2 text-center text-xs font-bold text-[#594532]">{category.name}</span>
            </button>)}
          </div>}
          {foodsLoading && <p className="mt-8 text-sm text-[#817568]">Preparing the menu…</p>}
          {foodsError && <p className="mt-8 rounded-xl bg-white p-5 text-sm text-[#9b4d28]">We couldn't load the menu just now. Please refresh and try again.</p>}
          {foods && foods.length > 0 && <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">{foods.map((food) => <FoodCard key={food.id} food={food}/>)}</div>}
          {foods && foods.length === 0 && <div className="mt-8 rounded-2xl border border-dashed border-[#d9c8b2] bg-white/70 p-8 text-center"><p className="font-serif text-xl text-[#594532]">Nothing on this shelf just yet.</p><p className="mt-2 text-sm text-[#897d70]">Try another category or clear your search.</p><button onClick={() => {setSearch('');setActiveCategory('');}} className="mt-4 text-sm font-bold text-[#9b4d28]">Show all dishes</button></div>}
          {!restaurant && restaurants && <p className="mt-6 text-center text-xs text-[#9a8b7b]">Our kitchen menu is being prepared. Please check back shortly.</p>}
        </div>
      </section>

      <section className="kw-shell py-14 sm:py-16">
        <div className="relative overflow-hidden rounded-[28px] bg-[#713b24] px-7 py-10 text-white sm:px-12 sm:py-12">
          <div className="absolute -right-12 -top-24 h-72 w-72 rounded-full border-[35px] border-white/5"/>
          <div className="relative flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div className="max-w-xl"><p className="kw-eyebrow !text-[#e9bd83]">Your table is waiting</p><h2 className="mt-3 font-serif text-3xl font-bold tracking-tight sm:text-4xl">Good food makes a good day.</h2><p className="mt-3 text-sm leading-6 text-white/70">Order your favourites from KwaMadhe Kitchen and enjoy a little happiness at home.</p></div>
            <button onClick={showMenu} className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#f1d2a5] px-6 py-3 text-sm font-extrabold text-[#4b2a1b] transition hover:bg-white">Order now <ArrowRight size={17}/></button>
          </div>
        </div>
      </section>
    </div>
  );
}
