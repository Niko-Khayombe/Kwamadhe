import { apiClient } from './apiClient';
import type { ApiResponse, Restaurant } from '../types';

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface RestaurantQuery {
  page?: number;
  limit?: number;
  search?: string;
  cuisineType?: string;
}

export async function fetchRestaurants(query: RestaurantQuery = {}): Promise<PaginatedResult<Restaurant>> {
  const { data } = await apiClient.get<ApiResponse<PaginatedResult<Restaurant>>>('/restaurants', {
    params: query,
  });
  return data.data;
}

export async function fetchRestaurant(id: string): Promise<Restaurant> {
  const { data } = await apiClient.get<ApiResponse<Restaurant>>(`/restaurants/${id}`);
  return data.data;
}

export interface RestaurantInput {
  name: string;
  description: string;
  logoUrl?: string;
  coverImageUrl?: string;
  location: string;
  cuisineType: string;
  deliveryTimeMin: number;
  deliveryTimeMax: number;
  deliveryFee: number;
  openingHours?: string;
  isOpen?: boolean;
}

export async function createRestaurant(payload: RestaurantInput): Promise<Restaurant> {
  const { data } = await apiClient.post<ApiResponse<Restaurant>>('/restaurants', payload);
  return data.data;
}

export async function updateRestaurant(id: string, payload: Partial<RestaurantInput>): Promise<Restaurant> {
  const { data } = await apiClient.patch<ApiResponse<Restaurant>>(`/restaurants/${id}`, payload);
  return data.data;
}

export async function deleteRestaurant(id: string): Promise<void> {
  await apiClient.delete(`/restaurants/${id}`);
}
