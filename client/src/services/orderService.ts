import { apiClient } from './apiClient';
import type { ApiResponse, Order, Food } from '../types';

export interface OrderItem {
  id: string;
  quantity: number;
  price: number;
  food: Food;
  review?: { id: string } | null;
}

export interface FullOrder extends Order {
  orderNumber: string;
  items: OrderItem[];
  restaurant?: { id: string; name: string };
  address?: {
    fullName: string;
    phone: string;
    county: string;
    city: string;
    street: string;
    buildingHouse?: string;
    deliveryInstructions?: string;
  };
}

export interface CreateOrderPayload {
  addressId: string;
  couponCode?: string;
}

export async function createOrder(payload: CreateOrderPayload): Promise<FullOrder> {
  // A fresh idempotency key per checkout attempt — if the request is retried
  // (e.g. a flaky connection causes the client to resend), the backend
  // recognizes the key and returns the original order instead of a duplicate.
  const idempotencyKey = crypto.randomUUID();
  const { data } = await apiClient.post<ApiResponse<FullOrder>>('/orders', payload, {
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  return data.data;
}

export async function fetchOrders(): Promise<FullOrder[]> {
  const { data } = await apiClient.get<ApiResponse<FullOrder[]>>('/orders');
  return data.data;
}

export async function fetchOrder(id: string): Promise<FullOrder> {
  const { data } = await apiClient.get<ApiResponse<FullOrder>>(`/orders/${id}`);
  return data.data;
}

export async function cancelOrder(id: string): Promise<FullOrder> {
  const { data } = await apiClient.post<ApiResponse<FullOrder>>(`/orders/${id}/cancel`);
  return data.data;
}
