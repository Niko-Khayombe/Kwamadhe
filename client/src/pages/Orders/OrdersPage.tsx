import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchOrders } from '../../services/orderService';

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  PREPARING: 'Preparing',
  READY: 'Ready',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export default function OrdersPage() {
  const { data: orders, isLoading, isError } = useQuery({ queryKey: ['orders'], queryFn: fetchOrders });

  if (isLoading) {
    return <p className="px-4 py-16 text-center text-sm text-neutral-500">Loading your orders…</p>;
  }

  if (isError) {
    return <p className="px-4 py-16 text-center text-sm text-red-600">Unable to load your orders.</p>;
  }

  if (!orders || orders.length === 0) {
    return (
      <div className="px-4 py-16 text-center">
        <h1 className="text-xl font-semibold">No orders yet</h1>
        <p className="mt-2 text-sm text-neutral-500">Your order history will show up here.</p>
        <Link to="/restaurants" className="mt-4 inline-block rounded-lg bg-primary-600 px-5 py-2 text-sm font-semibold text-white">
          Browse restaurants
        </Link>
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold">Your Orders</h1>
      <ul className="mt-6 space-y-3">
        {orders.map((order) => (
          <li key={order.id}>
            <Link
              to={`/orders/${order.id}`}
              className="flex items-center justify-between rounded-xl border border-neutral-200 p-4 text-sm hover:border-primary-500 dark:border-neutral-800"
            >
              <div>
                <p className="font-semibold">{order.orderNumber}</p>
                <p className="text-neutral-500">{order.restaurant?.name}</p>
                <p className="mt-1 text-xs text-neutral-400">{new Date(order.createdAt).toLocaleDateString()}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold">KES {order.total.toLocaleString()}</p>
                <p className="text-xs text-primary-600">{STATUS_LABELS[order.status] ?? order.status}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
