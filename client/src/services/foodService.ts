import { apiClient } from './apiClient';
import type { ApiResponse, Food } from '../types';
import type { PaginatedResult } from './restaurantService';

export interface FoodQuery {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
  restaurantId?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  sort?: 'popularity' | 'price_asc' | 'price_desc' | 'rating';
}

export async function fetchFoods(query: FoodQuery = {}): Promise<PaginatedResult<Food & { restaurant?: { id: string; name: string } }>> {
  const { data } = await apiClient.get<ApiResponse<PaginatedResult<Food & { restaurant?: { id: string; name: string } }>>>('/foods', { params: query });
  return data.data;
}

export async function fetchFood(id: string): Promise<Food> {
  const { data } = await apiClient.get<ApiResponse<Food>>(`/foods/${id}`);
  return data.data;
}

export interface FoodInput {
  name: string;
  description: string;
  imageUrl?: string;
  price: number;
  categoryId: string;
  restaurantId: string;
  preparationTime: number;
  isAvailable?: boolean;
}

export async function createFood(payload: FoodInput): Promise<Food> {
  const { data } = await apiClient.post<ApiResponse<Food>>('/foods', payload);
  return data.data;
}

export async function updateFood(id: string, payload: Partial<FoodInput>): Promise<Food> {
  const { data } = await apiClient.patch<ApiResponse<Food>>(`/foods/${id}`, payload);
  return data.data;
}

export async function deleteFood(id: string): Promise<void> {
  await apiClient.delete(`/foods/${id}`);
}
