import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchCart, addCartItem, updateCartItem, removeCartItem, clearCart, type Cart } from '../services/cartService';
import { useAuth } from '../context/AuthContext';

const CART_QUERY_KEY = ['cart'];

export function useCart() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const cartQuery = useQuery({
    queryKey: CART_QUERY_KEY,
    queryFn: fetchCart,
    enabled: Boolean(user),
  });

  function setCart(cart: Cart) {
    queryClient.setQueryData(CART_QUERY_KEY, cart);
  }

  const addItem = useMutation({
    mutationFn: ({ foodId, quantity }: { foodId: string; quantity?: number }) => addCartItem(foodId, quantity),
    onSuccess: setCart,
  });

  const updateItem = useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) => updateCartItem(itemId, quantity),
    onSuccess: setCart,
  });

  const removeItem = useMutation({
    mutationFn: (itemId: string) => removeCartItem(itemId),
    onSuccess: setCart,
  });

  const clear = useMutation({
    mutationFn: clearCart,
    onSuccess: setCart,
  });

  const itemCount = cartQuery.data?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

  return {
    cart: cartQuery.data,
    isLoading: cartQuery.isLoading,
    itemCount,
    addItem,
    updateItem,
    removeItem,
    clear,
  };
}
