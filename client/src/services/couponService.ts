import { apiClient } from './apiClient';
import type { ApiResponse } from '../types';

export interface CouponValidationResult {
  coupon: { id: string; code: string; discountType: 'PERCENTAGE' | 'FIXED_AMOUNT'; discountValue: number };
  discount: number;
}

export async function validateCoupon(code: string, subtotal: number): Promise<CouponValidationResult> {
  const { data } = await apiClient.get<ApiResponse<CouponValidationResult>>('/coupons/validate', {
    params: { code, subtotal },
  });
  return data.data;
}
