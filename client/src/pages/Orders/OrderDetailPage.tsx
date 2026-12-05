import { useParams, Link } from 'react-router-dom';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Circle } from 'lucide-react';
import { fetchOrder, cancelOrder } from '../../services/orderService';
import { fetchPaymentForOrder } from '../../services/paymentService';
import ReviewForm from '../../components/orders/ReviewForm';

const TRACKING_STEPS: { status: string; label: string }[] = [
  { status: 'PENDING', label: 'Order Placed' },
  { status: 'CONFIRMED', label: 'Order Confirmed' },
  { status: 'PREPARING', label: 'Preparing Food' },
  { status: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { status: 'DELIVERED', label: 'Delivered' },
];

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [reviewingItemId, setReviewingItemId] = useState<string | null>(null);

  const { data: order, isLoading, isError } = useQuery({
    queryKey: ['order', id],
    queryFn: () => fetchOrder(id!),
    enabled: Boolean(id),
  });

  const { data: payment } = useQuery({
    queryKey: ['payment', id],
    queryFn: () => fetchPaymentForOrder(id!),
    enabled: Boolean(id),
    retry: false,
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelOrder(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });

  if (isLoading) {
    return <p className="px-4 py-16 text-center text-sm text-neutral-500">Loading order…</p>;
  }

  if (isError || !order) {
    return <p className="px-4 py-16 text-center text-sm text-red-600">Unable to load this order.</p>;
  }

  const isCancelled = order.status === 'CANCELLED';
  const currentStepIndex = TRACKING_STEPS.findIndex((s) => s.status === order.status);
  const canCancel = order.status === 'PENDING' || order.status === 'CONFIRMED';

  return (
    <section className="mx-auto max-w-2xl px-4 py-10">
      <Link to="/orders" className="text-sm text-primary-600 hover:underline">
        ← Back to orders
      </Link>

      <div className="mt-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">{order.orderNumber}</h1>
        {canCancel && (
          <button
            onClick={() => cancelMutation.mutate()}
            disabled={cancelMutation.isPending}
            className="text-sm text-red-600 hover:underline disabled:opacity-50"
          >
            Cancel order
          </button>
        )}
      </div>
      <p className="text-sm text-neutral-500">{order.restaurant?.name}</p>
      {payment && (
        <p className="mt-1 text-xs">
          <span className="text-neutral-400">Payment ({payment.method}): </span>
          <span
            className={
              payment.status === 'PAID'
                ? 'text-green-600'
                : payment.status === 'FAILED'
                  ? 'text-red-600'
                  : 'text-amber-600'
            }
          >
            {payment.status}
          </span>
        </p>
      )}

      {/* Tracking timeline */}
      {isCancelled ? (
        <p className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-950/20">
          This order was cancelled.
        </p>
      ) : (
        <ol className="mt-6 space-y-3">
          {TRACKING_STEPS.map((step, i) => {
            const done = i <= currentStepIndex;
            return (
              <li key={step.status} className="flex items-center gap-3 text-sm">
                {done ? (
                  <CheckCircle2 className="h-5 w-5 text-primary-600" />
                ) : (
                  <Circle className="h-5 w-5 text-neutral-300 dark:text-neutral-700" />
                )}
                <span className={done ? 'font-medium' : 'text-neutral-400'}>{step.label}</span>
              </li>
            );
          })}
        </ol>
      )}

      <h2 className="mt-8 text-sm font-semibold text-neutral-500">Delivery address</h2>
      {order.address && (
        <p className="mt-1 text-sm">
          {order.address.fullName} — {order.address.street}, {order.address.city}, {order.address.county}
        </p>
      )}

      <h2 className="mt-6 text-sm font-semibold text-neutral-500">Items</h2>
      <ul className="mt-2 divide-y divide-neutral-200 text-sm dark:divide-neutral-800">
        {order.items.map((item) => (
          <li key={item.id} className="py-2">
            <div className="flex justify-between">
              <span>
                {item.quantity} × {item.food.name}
              </span>
              <span>KES {(item.price * item.quantity).toLocaleString()}</span>
            </div>
            {order.status === 'DELIVERED' && (
              <div className="mt-2">
                {item.review ? (
                  <p className="text-xs text-neutral-400">You've reviewed this item.</p>
                ) : reviewingItemId === item.id ? (
                  <ReviewForm
                    orderItemId={item.id}
                    foodName={item.food.name}
                    onDone={() => {
                      setReviewingItemId(null);
                      queryClient.invalidateQueries({ queryKey: ['order', id] });
                    }}
                  />
                ) : (
                  <button
                    onClick={() => setReviewingItemId(item.id)}
                    className="text-xs text-primary-600 hover:underline"
                  >
                    Leave a review
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-4 space-y-1 border-t border-neutral-200 pt-3 text-sm dark:border-neutral-800">
        <div className="flex justify-between text-neutral-500">
          <span>Subtotal</span>
          <span>KES {order.subtotal.toLocaleString()}</span>
        </div>
        <div className="flex justify-between text-neutral-500">
          <span>Delivery fee</span>
          <span>KES {order.deliveryFee.toLocaleString()}</span>
        </div>
        {order.discount > 0 && (
          <div className="flex justify-between text-green-600">
            <span>Discount</span>
            <span>-KES {order.discount.toLocaleString()}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-neutral-200 pt-2 text-base font-semibold dark:border-neutral-800">
          <span>Total</span>
          <span>KES {order.total.toLocaleString()}</span>
        </div>
      </div>
    </section>
  );
}
