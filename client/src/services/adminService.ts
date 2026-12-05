import { apiClient } from './apiClient';
import type { ApiResponse } from '../types';

export interface DashboardStats {
  totalUsers: number;
  totalRestaurants: number;
  totalFoods: number;
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  revenue: number;
}

export interface OrdersByStatus {
  status: string;
  count: number;
}

export interface PopularFood {
  food: { id: string; name: string } | undefined;
  totalOrdered: number;
}

export interface SalesPoint {
  day?: string;
  month?: string;
  total: number;
}

export interface AdminUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: 'CUSTOMER' | 'ADMIN';
  createdAt: string;
}

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const { data } = await apiClient.get<ApiResponse<DashboardStats>>('/admin/dashboard');
  return data.data;
}

export async function fetchOrdersByStatus(): Promise<OrdersByStatus[]> {
  const { data } = await apiClient.get<ApiResponse<OrdersByStatus[]>>('/admin/dashboard/orders-by-status');
  return data.data;
}

export async function fetchPopularFoods(): Promise<PopularFood[]> {
  const { data } = await apiClient.get<ApiResponse<PopularFood[]>>('/admin/dashboard/popular-foods');
  return data.data;
}

export async function fetchDailySales(): Promise<SalesPoint[]> {
  const { data } = await apiClient.get<ApiResponse<SalesPoint[]>>('/admin/dashboard/sales-daily');
  return data.data;
}

export async function fetchAdminUsers(): Promise<AdminUser[]> {
  const { data } = await apiClient.get<ApiResponse<AdminUser[]>>('/admin/users');
  return data.data;
}

export interface AdminReview {
  id: string;
  rating: number;
  comment?: string;
  createdAt: string;
  user: { firstName: string; lastName: string };
  food: { name: string };
}

export async function fetchAdminReviews(): Promise<AdminReview[]> {
  const { data } = await apiClient.get<ApiResponse<AdminReview[]>>('/admin/reviews');
  return data.data;
}
