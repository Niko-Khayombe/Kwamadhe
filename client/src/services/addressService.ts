import { apiClient } from './apiClient';
import type { ApiResponse } from '../types';

export interface Address {
  id: string;
  fullName: string;
  phone: string;
  county: string;
  city: string;
  street: string;
  buildingHouse?: string;
  deliveryInstructions?: string;
  isDefault: boolean;
}

export type AddressInput = Omit<Address, 'id' | 'isDefault'> & { isDefault?: boolean };

export async function fetchAddresses(): Promise<Address[]> {
  const { data } = await apiClient.get<ApiResponse<Address[]>>('/addresses');
  return data.data;
}

export async function createAddress(payload: AddressInput): Promise<Address> {
  const { data } = await apiClient.post<ApiResponse<Address>>('/addresses', payload);
  return data.data;
}
