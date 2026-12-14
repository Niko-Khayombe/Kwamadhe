import { apiClient } from "./apiClient";
import type { ApiResponse, PaymentStatus } from "../types";
import type { FullOrder } from "./orderService";
import type { Address } from "./addressService";

export interface CheckoutPayment {
  id: string;
  amount: number;
  method: string;
  status: PaymentStatus;
  providerRef?: string | null;
  mpesaReceiptNumber?: string | null;
  checkoutRequestId?: string | null;
  resultDescription?: string | null;
  paidAt?: string | null;
}

export interface Checkout {
  id: string;
  subtotal: number;
  deliveryFee: number;
  tax: number;
  discount: number;
  total: number;
  couponCode?: string | null;
  address: Address;
  orders: FullOrder[];
  payment: CheckoutPayment | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCheckoutPayload {
  addressId: string;
  couponCode?: string;
  paymentMethod: string;
}

export async function createCheckout(
  payload: CreateCheckoutPayload,
  idempotencyKey: string,
): Promise<Checkout> {
  const { data } = await apiClient.post<ApiResponse<Checkout>>(
    "/checkouts",
    payload,
    { headers: { "Idempotency-Key": idempotencyKey } },
  );
  return data.data;
}

export async function fetchCheckout(id: string): Promise<Checkout> {
  const { data } = await apiClient.get<ApiResponse<Checkout>>(
    `/checkouts/${id}`,
  );
  return data.data;
}

export interface MpesaInitiation {
  paymentId: string;
  status: PaymentStatus;
  checkoutRequestId: string | null;
  customerMessage?: string;
  message?: string;
}

export async function initiateMpesaPayment(
  checkoutId: string,
  phoneNumber: string,
): Promise<MpesaInitiation> {
  const { data } = await apiClient.post<ApiResponse<MpesaInitiation>>(
    `/payments/checkout/${checkoutId}/mpesa`,
    { phoneNumber },
  );
  return data.data;
}
