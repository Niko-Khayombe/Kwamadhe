import { Link } from 'react-router-dom';
import { UtensilsCrossed, ArrowUpRight } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-[#2b211a] text-white">
      <div className="kw-shell grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_.7fr_.7fr] lg:py-14">
        <div>
          <Link to="/" className="inline-flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#e7c18e] text-[#542d1d]"><UtensilsCrossed size={20}/></span>
            <span><strong className="block font-serif text-2xl tracking-tight">KwaMadhe</strong><span className="text-[9px] font-bold uppercase tracking-[.22em] text-[#d7b58c]">Good food. Good mood.</span></span>
          </Link>
          <p className="mt-5 max-w-sm text-sm leading-6 text-white/60">Bringing people closer to the food they love, one delicious order at a time.</p>
        </div>
        <div>
          <h3 className="text-xs font-extrabold uppercase tracking-[.17em] text-[#e7c18e]">Explore</h3>
          <div className="mt-4 flex flex-col gap-3 text-sm text-white/70">
            <Link to="/" className="hover:text-white">Home</Link><Link to="/restaurants" className="hover:text-white">Restaurants</Link><Link to="/cart" className="hover:text-white">Your bag</Link><Link to="/orders" className="hover:text-white">Your orders</Link>
          </div>
        </div>
        <div>
          <h3 className="text-xs font-extrabold uppercase tracking-[.17em] text-[#e7c18e]">Your KwaMadhe</h3>
          <div className="mt-4 flex flex-col gap-3 text-sm text-white/70">
            <Link to="/profile" className="hover:text-white">My account</Link><Link to="/favorites" className="hover:text-white">Saved favourites</Link><Link to="/login" className="inline-flex items-center gap-1 hover:text-white">Join us <ArrowUpRight size={14}/></Link>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="kw-shell flex flex-col items-center justify-between gap-3 py-5 text-xs text-white/45 sm:flex-row">
          <p>© {new Date().getFullYear()} KwaMadhe. Made for good food moments.</p>
          <p>Fresh choices. Local flavour. Delivered with care.</p>
        </div>
      </div>
    </footer>
  );
}
