import { apiClient } from './apiClient';
import type { ApiResponse } from '../types';

export interface Coupon {
  id: string;
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: number;
  minimumOrder?: number;
  maximumDiscount?: number;
  usageLimit?: number;
  timesUsed: number;
  isActive: boolean;
  expiresAt?: string;
}

export interface CouponInput {
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: number;
  minimumOrder?: number;
  maximumDiscount?: number;
  usageLimit?: number;
  expiresAt?: string;
  isActive?: boolean;
}

export async function fetchCoupons(): Promise<Coupon[]> {
  const { data } = await apiClient.get<ApiResponse<Coupon[]>>('/coupons');
  return data.data;
}

export async function createCoupon(payload: CouponInput): Promise<Coupon> {
  const { data } = await apiClient.post<ApiResponse<Coupon>>('/coupons', payload);
  return data.data;
}

export async function updateCoupon(id: string, payload: Partial<CouponInput>): Promise<Coupon> {
  const { data } = await apiClient.patch<ApiResponse<Coupon>>(`/coupons/${id}`, payload);
  return data.data;
}

export async function deleteCoupon(id: string): Promise<void> {
  await apiClient.delete(`/coupons/${id}`);
}
