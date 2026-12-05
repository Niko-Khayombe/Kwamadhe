import { apiClient } from './apiClient';
import type { ApiResponse, Category } from '../types';

export async function fetchCategories(): Promise<Category[]> {
  const { data } = await apiClient.get<ApiResponse<Category[]>>('/categories');
  return data.data;
}

export async function createCategory(payload: { name: string; imageUrl?: string }): Promise<Category> {
  const { data } = await apiClient.post<ApiResponse<Category>>('/categories', payload);
  return data.data;
}

export async function deleteCategory(id: string): Promise<void> {
  await apiClient.delete(`/categories/${id}`);
}
