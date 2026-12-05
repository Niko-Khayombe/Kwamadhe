import { apiClient } from './apiClient';
import type { ApiResponse } from '../types';

export interface Payment {
  id: string;
  orderId: string;
  status: 'PENDING' | 'PROCESSING' | 'PAID' | 'FAILED' | 'REFUNDED';
  amount: number;
  method: string;
  providerRef?: string;
  paidAt?: string;
}

export async function createPayment(orderId: string, method: string): Promise<Payment> {
  const { data } = await apiClient.post<ApiResponse<Payment>>('/payments', { orderId, method });
  return data.data;
}

export async function fetchPaymentForOrder(orderId: string): Promise<Payment> {
  const { data } = await apiClient.get<ApiResponse<Payment>>(`/payments/order/${orderId}`);
  return data.data;
}
