import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../hooks/useCart';

export default function CartPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { cart, isLoading, updateItem, removeItem, clear } = useCart();

  if (!user) {
    return (
      <section className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-xl font-semibold">Your cart</h1>
        <p className="mt-2 text-sm text-neutral-500">Log in to see items you've added to your cart.</p>
        <Link to="/login" className="mt-4 inline-block rounded-lg bg-primary-600 px-5 py-2 text-sm font-semibold text-white">
          Log in
        </Link>
      </section>
    );
  }

  if (isLoading) {
    return <p className="px-4 py-16 text-center text-sm text-neutral-500">Loading your cart…</p>;
  }

  if (!cart || cart.items.length === 0) {
    return (
      <section className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-xl font-semibold">Your cart is empty</h1>
        <p className="mt-2 text-sm text-neutral-500">Browse restaurants and add something delicious.</p>
        <Link to="/restaurants" className="mt-4 inline-block rounded-lg bg-primary-600 px-5 py-2 text-sm font-semibold text-white">
          Browse restaurants
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-2xl px-4 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Your Cart</h1>
        <button onClick={() => clear.mutate()} className="text-sm text-neutral-500 hover:text-red-600">
          Clear cart
        </button>
      </div>

      <div className="mt-6 space-y-8">
        {cart.restaurants.map((group) => (
          <div key={group.restaurant.id}>
            <div className="mb-3 flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
              <h2 className="font-semibold">{group.restaurant.name}</h2>
              <span className="text-xs text-neutral-500">
                {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {group.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 py-4">
                  <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-lg bg-neutral-100 dark:bg-neutral-900">
                    {item.food.imageUrl && (
                      <img src={item.food.imageUrl} alt={item.food.name} className="h-full w-full object-cover" />
                    )}
                  </div>

                  <div className="flex-1">
                    <p className="font-medium">{item.food.name}</p>
                    <p className="text-sm text-neutral-500">
                      KES {item.food.price.toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => updateItem.mutate({ itemId: item.id, quantity: Math.max(1, item.quantity - 1) })}
                      className="rounded-full border border-neutral-300 p-1 hover:border-primary-500 dark:border-neutral-700"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm">{item.quantity}</span>
                    <button
                      onClick={() => updateItem.mutate({ itemId: item.id, quantity: item.quantity + 1 })}
                      className="rounded-full border border-neutral-300 p-1 hover:border-primary-500 dark:border-neutral-700"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    onClick={() => removeItem.mutate(item.id)}
                    className="text-neutral-400 hover:text-red-600"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>

            <div className="mt-3 space-y-1 rounded-lg bg-neutral-50 p-3 text-sm dark:bg-neutral-900">
              <div className="flex justify-between text-neutral-500">
                <span>Restaurant subtotal</span>
                <span>KES {group.subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-neutral-500">
                <span>Tax</span>
                <span>KES {group.tax.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-neutral-500">
                <span>Delivery fee</span>
                <span>KES {group.deliveryFee.toLocaleString()}</span>
              </div>
              <div className="flex justify-between border-t border-neutral-200 pt-2 font-semibold dark:border-neutral-700">
                <span>Restaurant total</span>
                <span>KES {group.total.toLocaleString()}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 space-y-2 border-t border-neutral-200 pt-4 text-sm dark:border-neutral-800">
        <div className="flex justify-between text-neutral-500">
          <span>Subtotal</span>
          <span>KES {cart.subtotal.toLocaleString()}</span>
        </div>
        <div className="flex justify-between text-neutral-500">
          <span>Delivery fee</span>
          <span>KES {cart.deliveryFee.toLocaleString()}</span>
        </div>
        <div className="flex justify-between text-neutral-500">
          <span>Tax</span>
          <span>KES {cart.tax.toLocaleString()}</span>
        </div>
        <div className="flex justify-between border-t border-neutral-200 pt-2 text-base font-semibold dark:border-neutral-800">
          <span>Total</span>
          <span>KES {cart.total.toLocaleString()}</span>
        </div>
      </div>

      <button
        onClick={() => navigate('/checkout')}
        className="mt-6 w-full rounded-lg bg-primary-600 py-3 text-sm font-semibold text-white transition hover:bg-primary-700"
      >
        Proceed to checkout
      </button>
    </section>
  );
}
