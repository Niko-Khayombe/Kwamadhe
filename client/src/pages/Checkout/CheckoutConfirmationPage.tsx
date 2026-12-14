import { useState } from "react";
import { isAxiosError } from "axios";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchCheckout,
  initiateMpesaPayment,
} from "../../services/checkoutService";

function formatCurrency(value: number) {
  return `KES ${value.toLocaleString()}`;
}

function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}

export default function CheckoutConfirmationPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [paymentMessage, setPaymentMessage] = useState("");

  const {
    data: checkout,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["checkouts", id],
    queryFn: () => fetchCheckout(id!),
    enabled: Boolean(id),
    refetchInterval: (query) =>
      query.state.data?.payment?.status === "PROCESSING" ? 4000 : false,
  });

  const mpesaMutation = useMutation({
    mutationFn: () =>
      initiateMpesaPayment(
        id!,
        phoneNumber.trim() || checkout?.address.phone || "",
      ),
    onSuccess: async (result) => {
      setPaymentMessage(
        result.customerMessage ??
          result.message ??
          "Check your phone and enter your M-Pesa PIN.",
      );
      await queryClient.invalidateQueries({ queryKey: ["checkouts", id] });
    },
    onError: (error) => {
      const message =
        isAxiosError(error) && error.response?.data?.message
          ? Array.isArray(error.response.data.message)
            ? error.response.data.message.join(", ")
            : error.response.data.message
          : error instanceof Error
            ? error.message
            : "Could not start M-Pesa payment. Please try again.";
      setPaymentMessage(message);
    },
  });

  if (isLoading) {
    return (
      <p className="px-4 py-16 text-center text-sm text-neutral-500">
        Loading checkout…
      </p>
    );
  }

  if (isError || !checkout) {
    return (
      <section className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-xl font-semibold">Checkout unavailable</h1>
        <p className="mt-2 text-sm text-neutral-500">
          We couldn't retrieve this checkout. It may not exist or may belong to
          another account.
        </p>
        <Link
          to="/orders"
          className="mt-5 inline-block text-sm font-semibold text-primary-600 hover:underline"
        >
          View my orders
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-3xl px-4 py-10">
      <div className="text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary-50 text-2xl text-primary-600 dark:bg-primary-950/30">
          ✓
        </div>
        <h1 className="mt-4 text-2xl font-bold">
          Your orders have been created
        </h1>
        <p className="mt-2 text-sm text-neutral-500">
          Your restaurant orders have been created under one checkout.
        </p>
      </div>

      <div className="mt-8 rounded-xl border border-neutral-200 p-5 dark:border-neutral-800">
        <h2 className="font-semibold">Combined payment</h2>
        <p className="mt-3 text-2xl font-bold">
          {formatCurrency(checkout.total)}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-neutral-500">Payment method</p>
            <p className="mt-1 font-medium">
              {checkout.payment?.method ?? "Not available"}
            </p>
          </div>
          <div>
            <p className="text-neutral-500">Payment status</p>
            <p className="mt-1 font-medium">
              {formatStatus(checkout.payment?.status ?? "UNKNOWN")}
            </p>
          </div>
          <div>
            <p className="text-neutral-500">Checkout reference</p>
            <p className="mt-1 break-all font-medium">{checkout.id}</p>
          </div>
          <div>
            <p className="text-neutral-500">Orders created</p>
            <p className="mt-1 font-medium">{checkout.orders.length}</p>
          </div>
          {checkout.payment?.mpesaReceiptNumber && (
            <div className="col-span-2">
              <p className="text-neutral-500">M-Pesa receipt</p>
              <p className="mt-1 font-semibold">
                {checkout.payment.mpesaReceiptNumber}
              </p>
            </div>
          )}
        </div>

        {checkout.payment?.status !== "PAID" && (
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
            Your payment is not yet confirmed. It will be marked as paid only
            after Safaricom's M-Pesa callback and server-side verification
            succeed.
          </p>
        )}

        {checkout.payment?.method === "MPESA" &&
          checkout.payment.status !== "PAID" && (
            <div className="mt-4 rounded-lg border border-neutral-200 p-4 dark:border-neutral-700">
              <h3 className="font-semibold">Pay securely with M-Pesa</h3>
              <p className="mt-1 text-sm text-neutral-500">
                Enter the Safaricom number that should receive the STK payment
                prompt.
              </p>
              <label
                htmlFor="mpesa-phone"
                className="mt-3 block text-sm font-medium"
              >
                M-Pesa phone number
              </label>
              <input
                id="mpesa-phone"
                type="tel"
                autoComplete="tel"
                value={phoneNumber || checkout.address.phone || ""}
                onChange={(event) => setPhoneNumber(event.target.value)}
                placeholder="0712345678"
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-primary-500 dark:border-neutral-700"
              />
              <button
                type="button"
                onClick={() => mpesaMutation.mutate()}
                disabled={
                  mpesaMutation.isPending ||
                  checkout.payment.status === "PROCESSING" ||
                  !(phoneNumber.trim() || checkout.address.phone || "").trim()
                }
                className="mt-3 w-full rounded-lg bg-primary-600 px-4 py-3 text-sm font-semibold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {mpesaMutation.isPending
                  ? "Sending payment prompt…"
                  : checkout.payment.status === "PROCESSING"
                    ? "M-Pesa prompt pending"
                    : `Pay ${formatCurrency(checkout.total)} with M-Pesa`}
              </button>
              {paymentMessage && (
                <p
                  role="status"
                  className="mt-3 text-sm text-neutral-600 dark:text-neutral-300"
                >
                  {paymentMessage}
                </p>
              )}
              {checkout.payment.status === "PROCESSING" && (
                <p className="mt-2 text-xs text-neutral-500">
                  This page checks for payment confirmation automatically.
                  Complete the prompt on your phone.
                </p>
              )}
              {checkout.payment.status === "PROCESSING" &&
                checkout.payment.resultDescription && (
                  <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                    {checkout.payment.resultDescription}
                  </p>
                )}
              {checkout.payment.status === "FAILED" && (
                <p className="mt-2 text-sm text-red-600">
                  The previous M-Pesa request failed. Contact support if money
                  was deducted before trying again.
                </p>
              )}
            </div>
          )}

        <div className="mt-5 space-y-2 border-t border-neutral-200 pt-4 text-sm dark:border-neutral-800">
          <div className="flex justify-between text-neutral-500">
            <span>Subtotal</span>
            <span>{formatCurrency(checkout.subtotal)}</span>
          </div>
          <div className="flex justify-between text-neutral-500">
            <span>Delivery fees</span>
            <span>{formatCurrency(checkout.deliveryFee)}</span>
          </div>
          <div className="flex justify-between text-neutral-500">
            <span>Tax</span>
            <span>{formatCurrency(checkout.tax)}</span>
          </div>
          {checkout.discount > 0 && (
            <div className="flex justify-between text-green-600">
              <span>Discount</span>
              <span>-{formatCurrency(checkout.discount)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-neutral-200 pt-3 text-base font-bold dark:border-neutral-800">
            <span>Combined total</span>
            <span>{formatCurrency(checkout.total)}</span>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <h2 className="text-lg font-semibold">Your restaurant orders</h2>
        <div className="mt-3 space-y-3">
          {checkout.orders.map((order) => (
            <article
              key={order.id}
              className="rounded-xl border border-neutral-200 p-4 dark:border-neutral-800"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold">
                    {order.restaurant?.name ?? "Restaurant"}
                  </h3>
                  <p className="mt-1 text-xs text-neutral-500">
                    Order {order.orderNumber}
                  </p>
                </div>
                <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium dark:bg-neutral-800">
                  {formatStatus(order.status)}
                </span>
              </div>

              <ul className="mt-3 space-y-1 text-sm text-neutral-600 dark:text-neutral-400">
                {order.items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-3">
                    <span>
                      {item.quantity} × {item.food.name}
                    </span>
                    <span>{formatCurrency(item.price * item.quantity)}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-3 flex items-center justify-between border-t border-neutral-200 pt-3 text-sm dark:border-neutral-800">
                <span className="font-medium">Order total</span>
                <span className="font-semibold">
                  {formatCurrency(order.total)}
                </span>
              </div>

              <Link
                to={`/orders/${order.id}`}
                className="mt-3 inline-block text-sm font-semibold text-primary-600 hover:underline"
              >
                View order details
              </Link>
            </article>
          ))}
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-neutral-200 p-4 text-sm dark:border-neutral-800">
        <h2 className="font-semibold">Delivery address</h2>
        <p className="mt-2">{checkout.address.fullName}</p>
        <p className="text-neutral-500">
          {checkout.address.street}, {checkout.address.city},{" "}
          {checkout.address.county}
        </p>
        <p className="text-neutral-500">{checkout.address.phone}</p>
        {checkout.address.buildingHouse && (
          <p className="text-neutral-500">{checkout.address.buildingHouse}</p>
        )}
        {checkout.address.deliveryInstructions && (
          <p className="mt-1 text-neutral-500">
            {checkout.address.deliveryInstructions}
          </p>
        )}
      </div>

      <Link
        to="/orders"
        className="mt-6 block w-full rounded-lg bg-primary-600 py-3 text-center text-sm font-semibold text-white hover:bg-primary-700"
      >
        View all orders
      </Link>
    </section>
  );
}
