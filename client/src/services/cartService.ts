import { apiClient } from './apiClient';
import type { ApiResponse, CartItem } from '../types';

export interface CartRestaurantGroup {
  restaurant: {
    id: string;
    name: string;
    logoUrl?: string;
    deliveryFee: number;
    isOpen: boolean;
  };
  items: (CartItem & { food: CartItem['food'] & { restaurant: { id: string; name: string } } })[];
  subtotal: number;
  tax: number;
  deliveryFee: number;
  total: number;
}

export interface Cart {
  id: string;
  items: CartItem[];
  restaurants: CartRestaurantGroup[];
  subtotal: number;
  tax: number;
  deliveryFee: number;
  total: number;
}

export async function fetchCart(): Promise<Cart> {
  const { data } = await apiClient.get<ApiResponse<Cart>>('/cart');
  return data.data;
}

export async function addCartItem(foodId: string, quantity = 1): Promise<Cart> {
  const { data } = await apiClient.post<ApiResponse<Cart>>('/cart/items', { foodId, quantity });
  return data.data;
}

export async function updateCartItem(itemId: string, quantity: number): Promise<Cart> {
  const { data } = await apiClient.patch<ApiResponse<Cart>>(`/cart/items/${itemId}`, { quantity });
  return data.data;
}

export async function removeCartItem(itemId: string): Promise<Cart> {
  const { data } = await apiClient.delete<ApiResponse<Cart>>(`/cart/items/${itemId}`);
  return data.data;
}

export async function clearCart(): Promise<Cart> {
  const { data } = await apiClient.delete<ApiResponse<Cart>>('/cart');
  return data.data;
}
