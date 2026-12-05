import { Link, useNavigate } from 'react-router-dom';
import { ShoppingCart, Heart, User, Menu, LogOut } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../hooks/useCart';

const navLinks = [
  { label: 'Home', to: '/' },
  { label: 'Restaurants', to: '/restaurants' },
  { label: 'Categories', to: '/categories' },
];

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/90 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/90">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/" className="text-xl font-bold text-primary-600">
          KwaMadhe
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="text-sm font-medium text-neutral-600 hover:text-primary-600 dark:text-neutral-300"
            >
              {link.label}
            </Link>
          ))}
          {user?.role === 'ADMIN' && (
            <Link
              to="/admin"
              className="text-sm font-medium text-neutral-600 hover:text-primary-600 dark:text-neutral-300"
            >
              Admin
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-4">
          <Link to="/favorites" aria-label="Favorites" className="hidden md:block">
            <Heart className="h-5 w-5 text-neutral-600 hover:text-primary-600 dark:text-neutral-300" />
          </Link>
          <Link to="/cart" aria-label="Cart" className="relative">
            <ShoppingCart className="h-5 w-5 text-neutral-600 hover:text-primary-600 dark:text-neutral-300" />
            {itemCount > 0 && (
              <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary-600 px-1 text-[10px] font-semibold text-white">
                {itemCount}
              </span>
            )}
          </Link>

          {user ? (
            <div className="hidden items-center gap-3 md:flex">
              <Link to="/profile" className="flex items-center gap-1 text-sm font-medium text-neutral-700 dark:text-neutral-200">
                <User className="h-5 w-5" />
                {user.firstName}
              </Link>
              <button
                onClick={handleLogout}
                aria-label="Log out"
                className="text-neutral-500 hover:text-primary-600"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <Link to="/login" aria-label="Account" className="hidden md:block">
              <User className="h-5 w-5 text-neutral-600 hover:text-primary-600 dark:text-neutral-300" />
            </Link>
          )}

          <button
            aria-label="Open menu"
            className="md:hidden"
            onClick={() => setMobileOpen((open) => !open)}
          >
            <Menu className="h-5 w-5 text-neutral-600 dark:text-neutral-300" />
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="flex flex-col gap-1 border-t border-neutral-200 px-4 py-3 md:hidden dark:border-neutral-800">
          {navLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="rounded px-2 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
              onClick={() => setMobileOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          {user?.role === 'ADMIN' && (
            <Link
              to="/admin"
              className="rounded px-2 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
              onClick={() => setMobileOpen(false)}
            >
              Admin
            </Link>
          )}
          {user ? (
            <>
              <Link
                to="/profile"
                className="rounded px-2 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
                onClick={() => setMobileOpen(false)}
              >
                Profile
              </Link>
              <button
                onClick={() => {
                  setMobileOpen(false);
                  handleLogout();
                }}
                className="rounded px-2 py-2 text-left text-sm font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                Log out
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="rounded px-2 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
              onClick={() => setMobileOpen(false)}
            >
              Login
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}
