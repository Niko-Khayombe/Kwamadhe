import { apiClient } from './apiClient';
import type { ApiResponse } from '../types';

export interface Review {
  id: string;
  rating: number;
  comment?: string;
  createdAt: string;
  user: { firstName: string; lastName: string };
}

export async function fetchReviewsForFood(foodId: string): Promise<Review[]> {
  const { data } = await apiClient.get<ApiResponse<Review[]>>(`/reviews/food/${foodId}`);
  return data.data;
}

export async function createReview(orderItemId: string, rating: number, comment?: string): Promise<Review> {
  const { data } = await apiClient.post<ApiResponse<Review>>('/reviews', { orderItemId, rating, comment });
  return data.data;
}
