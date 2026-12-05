import { apiClient } from './apiClient';
import type { ApiResponse } from '../types';
import type { FullOrder } from './orderService';

export interface AdminOrder extends FullOrder {
  user: { firstName: string; lastName: string; email: string };
  payment?: { status: string } | null;
}

export async function fetchAdminOrders(status?: string): Promise<AdminOrder[]> {
  const { data } = await apiClient.get<ApiResponse<AdminOrder[]>>('/admin/orders', {
    params: status ? { status } : undefined,
  });
  return data.data;
}

export async function updateOrderStatus(orderId: string, status: string): Promise<AdminOrder> {
  const { data } = await apiClient.patch<ApiResponse<AdminOrder>>(`/orders/${orderId}/status`, { status });
  return data.data;
}
