import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ShoppingBag, Heart, UserRound, Menu, LogOut, UtensilsCrossed, X, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../hooks/useCart';

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    setMobileOpen(false);
    navigate('/');
  }

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-full px-4 py-2 text-sm font-semibold transition ${isActive ? 'bg-[#f6ead9] text-[#91451f]' : 'text-[#62594e] hover:bg-[#f8f1e7] hover:text-[#91451f]'}`;

  return (
    <header className="sticky top-0 z-40 border-b border-[#eee5d9] bg-[#fffdf9]/95 backdrop-blur-xl">
      <div className="kw-shell flex h-[76px] items-center justify-between">
        <Link to="/" className="flex items-center gap-3" aria-label="KwaMadhe home">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#713b24] text-[#f7d9a9] shadow-md shadow-[#713b24]/15"><UtensilsCrossed size={21} strokeWidth={2.1}/></span>
          <span className="leading-none"><span className="block font-serif text-[1.55rem] font-bold tracking-[-.055em] text-[#35271e]">KwaMadhe</span><span className="mt-1 block text-[9px] font-bold uppercase tracking-[.23em] text-[#a16a43]">Kitchen & Takeaway</span></span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          <NavLink to="/" end className={linkClass}>Home</NavLink>
          <a href="/#menu" className="rounded-full px-4 py-2 text-sm font-semibold text-[#62594e] transition hover:bg-[#f8f1e7] hover:text-[#91451f]">Our menu</a>
          {user?.role === 'ADMIN' && <NavLink to="/admin" className={linkClass}>Admin</NavLink>}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <Link to="/favorites" aria-label="Favorites" className="hidden h-10 w-10 items-center justify-center rounded-full text-[#685c50] transition hover:bg-[#f8f1e7] hover:text-[#a94f1c] sm:flex"><Heart size={19}/></Link>
          <Link to="/cart" aria-label="Shopping cart" className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[#f7eee2] text-[#713b24] transition hover:bg-[#f0dfc9]">
            <ShoppingBag size={19}/>{itemCount > 0 && <span className="absolute -right-1 -top-1 flex h-[19px] min-w-[19px] items-center justify-center rounded-full border-2 border-[#fffdf9] bg-[#b65b2c] px-1 text-[10px] font-bold text-white">{itemCount}</span>}
          </Link>
          {user ? <div className="hidden items-center gap-2 md:flex"><Link to="/profile" className="flex items-center gap-2 rounded-full border border-[#eee5d9] px-3 py-2 text-sm font-semibold text-[#51463b] hover:bg-[#faf4eb]"><UserRound size={16}/>{user.firstName}<ChevronDown size={14}/></Link><button onClick={handleLogout} aria-label="Log out" className="flex h-9 w-9 items-center justify-center rounded-full text-[#8c8175] hover:bg-[#f8f1e7] hover:text-[#a94f1c]"><LogOut size={17}/></button></div> : <Link to="/login" className="hidden rounded-full bg-[#713b24] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#542817] md:inline-flex">Sign in</Link>}
          <button aria-label={mobileOpen ? 'Close menu' : 'Open menu'} className="flex h-10 w-10 items-center justify-center rounded-full border border-[#eee5d9] text-[#594b3d] md:hidden" onClick={() => setMobileOpen((open) => !open)}>{mobileOpen ? <X size={20}/> : <Menu size={20}/>}</button>
        </div>
      </div>
      {mobileOpen && <nav className="border-t border-[#eee5d9] bg-[#fffdf9] px-4 py-4 shadow-lg md:hidden"><div className="mx-auto flex max-w-6xl flex-col gap-1">
        <Link to="/" onClick={() => setMobileOpen(false)} className="rounded-full px-4 py-3 text-sm font-semibold text-[#62594e] hover:bg-[#f8f1e7]">Home</Link>
        <a href="/#menu" onClick={() => setMobileOpen(false)} className="rounded-full px-4 py-3 text-sm font-semibold text-[#62594e] hover:bg-[#f8f1e7]">Our menu</a>
        <Link to="/favorites" onClick={() => setMobileOpen(false)} className="rounded-full px-4 py-3 text-sm font-semibold text-[#62594e] hover:bg-[#f8f1e7]">Favourites</Link>
        {user ? <><Link to="/profile" onClick={() => setMobileOpen(false)} className="rounded-full px-4 py-3 text-sm font-semibold text-[#62594e] hover:bg-[#f8f1e7]">My account</Link><Link to="/orders" onClick={() => setMobileOpen(false)} className="rounded-full px-4 py-3 text-sm font-semibold text-[#62594e] hover:bg-[#f8f1e7]">My orders</Link><button onClick={handleLogout} className="mt-2 flex items-center gap-2 rounded-xl px-4 py-3 text-left text-sm font-semibold text-[#9a4428] hover:bg-[#fbf0e7]"><LogOut size={16}/> Sign out</button></> : <Link to="/login" onClick={() => setMobileOpen(false)} className="mt-2 rounded-xl bg-[#713b24] px-4 py-3 text-center text-sm font-bold text-white">Sign in / Create account</Link>}
        {user?.role === 'ADMIN' && <Link to="/admin" onClick={() => setMobileOpen(false)} className="rounded-full px-4 py-3 text-sm font-semibold text-[#62594e] hover:bg-[#f8f1e7]">Admin dashboard</Link>}
      </div></nav>}
    </header>
  );
}
