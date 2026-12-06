import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';
import ProtectedRoute from './ProtectedRoute';
import HomePage from '../pages/Home/HomePage';
import RestaurantsPage from '../pages/Restaurants/RestaurantsPage';
import RestaurantDetailPage from '../pages/Restaurants/RestaurantDetailPage';
import FoodDetailPage from '../pages/Food/FoodDetailPage';
import FavoritesPage from '../pages/Favorites/FavoritesPage';
import CartPage from '../pages/Cart/CartPage';
import CheckoutPage from '../pages/Checkout/CheckoutPage';
import CheckoutConfirmationPage from '../pages/Checkout/CheckoutConfirmationPage';
import OrdersPage from '../pages/Orders/OrdersPage';
import OrderDetailPage from '../pages/Orders/OrderDetailPage';
import ProfilePage from '../pages/Profile/ProfilePage';
import LoginPage from '../pages/Auth/LoginPage';
import RegisterPage from '../pages/Auth/RegisterPage';

// Admin pages pull in recharts and are only ever visited by admins — lazy
// loading keeps that weight out of the bundle every regular customer downloads.
const AdminLayout = lazy(() => import('../layouts/AdminLayout'));
const AdminDashboardPage = lazy(() => import('../pages/Admin/AdminDashboardPage'));
const AdminUsersPage = lazy(() => import('../pages/Admin/AdminUsersPage'));
const AdminRestaurantsPage = lazy(() => import('../pages/Admin/AdminRestaurantsPage'));
const AdminCategoriesPage = lazy(() => import('../pages/Admin/AdminCategoriesPage'));
const AdminFoodsPage = lazy(() => import('../pages/Admin/AdminFoodsPage'));
const AdminOrdersPage = lazy(() => import('../pages/Admin/AdminOrdersPage'));
const AdminReviewsPage = lazy(() => import('../pages/Admin/AdminReviewsPage'));
const AdminCouponsPage = lazy(() => import('../pages/Admin/AdminCouponsPage'));

function AdminFallback() {
  return <p className="px-4 py-16 text-center text-sm text-neutral-500">Loading admin…</p>;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/restaurants" element={<RestaurantsPage />} />
        <Route path="/restaurants/:id" element={<RestaurantDetailPage />} />
        <Route path="/food/:id" element={<FoodDetailPage />} />
        <Route path="/favorites" element={<FavoritesPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Requires a logged-in user */}
        <Route element={<ProtectedRoute />}>
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/checkouts/:id" element={<CheckoutConfirmationPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/:id" element={<OrderDetailPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>

        {/* Requires a logged-in ADMIN user */}
        <Route element={<ProtectedRoute requireAdmin />}>
          <Route
            element={
              <Suspense fallback={<AdminFallback />}>
                <AdminLayout />
              </Suspense>
            }
          >
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/admin/restaurants" element={<AdminRestaurantsPage />} />
            <Route path="/admin/categories" element={<AdminCategoriesPage />} />
            <Route path="/admin/foods" element={<AdminFoodsPage />} />
            <Route path="/admin/orders" element={<AdminOrdersPage />} />
            <Route path="/admin/reviews" element={<AdminReviewsPage />} />
            <Route path="/admin/coupons" element={<AdminCouponsPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
