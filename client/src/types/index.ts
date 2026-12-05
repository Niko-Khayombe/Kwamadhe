export type UserRole = 'CUSTOMER' | 'ADMIN';

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: UserRole;
}

export interface Restaurant {
  id: string;
  name: string;
  description: string;
  logoUrl?: string;
  coverImageUrl?: string;
  location: string;
  rating: number;
  deliveryTimeMin: number;
  deliveryTimeMax: number;
  deliveryFee: number;
  cuisineType: string;
  isOpen: boolean;
}

export interface Category {
  id: string;
  name: string;
  imageUrl?: string;
}

export interface Food {
  id: string;
  name: string;
  description: string;
  imageUrl?: string;
  price: number;
  categoryId: string;
  restaurantId: string;
  rating: number;
  isAvailable: boolean;
  preparationTime: number;
}

export interface CartItem {
  id: string;
  foodId: string;
  food: Food;
  quantity: number;
}

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export type PaymentStatus = 'PENDING' | 'PROCESSING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface Order {
  id: string;
  status: OrderStatus;
  subtotal: number;
  deliveryFee: number;
  tax: number;
  discount: number;
  total: number;
  createdAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}
