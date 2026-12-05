import { apiClient } from './apiClient';
import type { ApiResponse, Food, Restaurant } from '../types';

export interface Favorite {
  id: string;
  type: 'FOOD' | 'RESTAURANT';
  food?: Food;
  restaurant?: Restaurant;
}

export async function fetchFavorites(): Promise<Favorite[]> {
  const { data } = await apiClient.get<ApiResponse<Favorite[]>>('/favorites');
  return data.data;
}

export async function addFavorite(type: 'FOOD' | 'RESTAURANT', id: string): Promise<Favorite> {
  const payload = type === 'FOOD' ? { type, foodId: id } : { type, restaurantId: id };
  const { data } = await apiClient.post<ApiResponse<Favorite>>('/favorites', payload);
  return data.data;
}

export async function removeFavorite(id: string): Promise<void> {
  await apiClient.delete(`/favorites/${id}`);
}
