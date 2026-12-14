import { apiClient } from './apiClient';
import type { ApiResponse, User } from '../types';

export interface RegisterPayload {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
}
export interface LoginPayload { email: string; password: string; }
interface AuthResult { accessToken: string; user: User; }
export type UpdateProfilePayload = Pick<User, 'firstName' | 'lastName' | 'phone'>;

export async function registerUser(payload: RegisterPayload): Promise<AuthResult> {
  const { data } = await apiClient.post<ApiResponse<AuthResult>>('/auth/register', payload);
  return data.data;
}
export async function loginUser(payload: LoginPayload): Promise<AuthResult> {
  const { data } = await apiClient.post<ApiResponse<AuthResult>>('/auth/login', payload);
  return data.data;
}
export async function logoutUser(): Promise<void> { await apiClient.post('/auth/logout'); }
export async function fetchCurrentUser(): Promise<User> {
  const { data } = await apiClient.get<ApiResponse<User>>('/auth/me');
  return data.data;
}
export async function updateUserProfile(payload: UpdateProfilePayload): Promise<User> {
  const { data } = await apiClient.patch<ApiResponse<User>>('/users/profile', payload);
  return data.data;
}
