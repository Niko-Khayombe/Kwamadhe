import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useCart } from "../../hooks/useCart";
import {
  fetchAddresses,
  createAddress,
  type Address,
} from "../../services/addressService";
import { validateCoupon } from "../../services/couponService";
import {
  createCheckout,
  type CreateCheckoutPayload,
} from "../../services/checkoutService";

type Step = "address" | "summary" | "payment";

const PAYMENT_METHODS = [
  { value: "MPESA", label: "M-Pesa" },
  { value: "CARD", label: "Card (coming soon)", disabled: true },
  { value: "STRIPE", label: "Stripe (coming soon)", disabled: true },
];

export default function CheckoutPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { cart, isLoading: cartLoading } = useCart();

  const [step, setStep] = useState<Step>("address");
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    null,
  );
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [appliedDiscount, setAppliedDiscount] = useState<number | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState("MPESA");
  const [orderError, setOrderError] = useState<string | null>(null);

  const { data: addresses, isLoading: addressesLoading } = useQuery({
    queryKey: ["addresses"],
    queryFn: fetchAddresses,
  });

  const [newAddress, setNewAddress] = useState({
    fullName: "",
    phone: "",
    county: "",
    city: "",
    street: "",
    buildingHouse: "",
    deliveryInstructions: "",
  });

  const createAddressMutation = useMutation({
    mutationFn: createAddress,
    onSuccess: (address) => {
      queryClient.setQueryData<Address[]>(["addresses"], (old) => [
        ...(old ?? []),
        address,
      ]);
      setSelectedAddressId(address.id);
      setShowNewAddress(false);
    },
  });

  const idempotencyRef = useRef<{ signature: string; key: string } | null>(
    null,
  );

  const checkoutMutation = useMutation({
    mutationFn: ({
      payload,
      key,
    }: {
      payload: CreateCheckoutPayload;
      key: string;
    }) => createCheckout(payload, key),
    onSuccess: (checkout) => {
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["checkouts"] });
      navigate(`/checkouts/${checkout.id}`);
    },
    onError: (error) => {
      if (isAxiosError(error) && error.response?.data?.message) {
        setOrderError(error.response.data.message);
      } else {
        setOrderError("Unable to place your checkout. Please try again.");
      }
    },
  });

  if (cartLoading || addressesLoading) {
    return (
      <p className="px-4 py-16 text-center text-sm text-neutral-500">
        Loading checkout…
      </p>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="px-4 py-16 text-center">
        <p className="text-sm text-neutral-500">Your cart is empty.</p>
      </div>
    );
  }

  const subtotal = cart.subtotal;
  const discount = appliedDiscount ?? 0;
  const total = Math.max(0, subtotal - discount + cart.tax + cart.deliveryFee);

  async function handleApplyCoupon() {
    setCouponError(null);
    if (!couponCode.trim()) return;
    try {
      const result = await validateCoupon(couponCode.trim(), subtotal);
      setAppliedDiscount(result.discount);
    } catch (error) {
      setAppliedDiscount(null);
      if (isAxiosError(error) && error.response?.data?.message) {
        setCouponError(error.response.data.message);
      } else {
        setCouponError("Unable to apply this coupon.");
      }
    }
  }

  function handlePlaceOrder() {
    if (!selectedAddressId) return;

    setOrderError(null);

    const payload: CreateCheckoutPayload = {
      addressId: selectedAddressId,
      couponCode: appliedDiscount ? couponCode.trim() : undefined,
      paymentMethod,
    };

    // Reuse the key for identical retries; generate a new one if checkout
    // details change after a failed attempt.
    const signature = JSON.stringify(payload);
    if (
      !idempotencyRef.current ||
      idempotencyRef.current.signature !== signature
    ) {
      idempotencyRef.current = {
        signature,
        key: crypto.randomUUID(),
      };
    }

    checkoutMutation.mutate({
      payload,
      key: idempotencyRef.current.key,
    });
  }

  return (
    <section className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold">Checkout</h1>

      {/* Step indicator */}
      <div className="mt-4 flex gap-4 text-sm">
        {(["address", "summary", "payment"] as Step[]).map((s, i) => (
          <span
            key={s}
            className={
              step === s ? "font-semibold text-primary-600" : "text-neutral-400"
            }
          >
            {i + 1}.{" "}
            {s === "address"
              ? "Delivery"
              : s === "summary"
                ? "Summary"
                : "Payment"}
          </span>
        ))}
      </div>

      {step === "address" && (
        <div className="mt-6 space-y-4">
          {addresses && addresses.length > 0 && !showNewAddress && (
            <div className="space-y-2">
              {addresses.map((address) => (
                <label
                  key={address.id}
                  className={`block cursor-pointer rounded-lg border p-3 text-sm ${
                    selectedAddressId === address.id
                      ? "border-primary-500 bg-primary-50 dark:bg-primary-950/20"
                      : "border-neutral-200 dark:border-neutral-800"
                  }`}
                >
                  <input
                    type="radio"
                    name="address"
                    className="mr-2"
                    checked={selectedAddressId === address.id}
                    onChange={() => setSelectedAddressId(address.id)}
                  />
                  <span className="font-medium">{address.fullName}</span> —{" "}
                  {address.street}, {address.city}, {address.county}
                </label>
              ))}
              <button
                onClick={() => setShowNewAddress(true)}
                className="text-sm text-primary-600 hover:underline"
              >
                + Add a new address
              </button>
            </div>
          )}

          {(!addresses || addresses.length === 0 || showNewAddress) && (
            <div className="space-y-3 rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
              <div className="grid grid-cols-2 gap-3">
                <input
                  placeholder="Full name"
                  className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
                  value={newAddress.fullName}
                  onChange={(e) =>
                    setNewAddress({ ...newAddress, fullName: e.target.value })
                  }
                />
                <input
                  placeholder="Phone number"
                  className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
                  value={newAddress.phone}
                  onChange={(e) =>
                    setNewAddress({ ...newAddress, phone: e.target.value })
                  }
                />
                <input
                  placeholder="County"
                  className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
                  value={newAddress.county}
                  onChange={(e) =>
                    setNewAddress({ ...newAddress, county: e.target.value })
                  }
                />
                <input
                  placeholder="City"
                  className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
                  value={newAddress.city}
                  onChange={(e) =>
                    setNewAddress({ ...newAddress, city: e.target.value })
                  }
                />
                <input
                  placeholder="Street"
                  className="col-span-2 rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
                  value={newAddress.street}
                  onChange={(e) =>
                    setNewAddress({ ...newAddress, street: e.target.value })
                  }
                />
                <input
                  placeholder="Building / House (optional)"
                  className="col-span-2 rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
                  value={newAddress.buildingHouse}
                  onChange={(e) =>
                    setNewAddress({
                      ...newAddress,
                      buildingHouse: e.target.value,
                    })
                  }
                />
                <input
                  placeholder="Delivery instructions (optional)"
                  className="col-span-2 rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
                  value={newAddress.deliveryInstructions}
                  onChange={(e) =>
                    setNewAddress({
                      ...newAddress,
                      deliveryInstructions: e.target.value,
                    })
                  }
                />
              </div>
              <button
                onClick={() => createAddressMutation.mutate(newAddress)}
                disabled={createAddressMutation.isPending}
                className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {createAddressMutation.isPending ? "Saving…" : "Save address"}
              </button>
            </div>
          )}

          <button
            onClick={() => setStep("summary")}
            disabled={!selectedAddressId}
            className="w-full rounded-lg bg-primary-600 py-3 text-sm font-semibold text-white disabled:opacity-40"
          >
            Continue
          </button>
        </div>
      )}

      {step === "summary" && (
        <div className="mt-6 space-y-4">
          <div className="space-y-5">
            {cart.restaurants.map((group) => (
              <div key={group.restaurant.id}>
                <h2 className="mb-2 font-semibold">{group.restaurant.name}</h2>
                <ul className="divide-y divide-neutral-200 text-sm dark:divide-neutral-800">
                  {group.items.map((item) => (
                    <li key={item.id} className="flex justify-between py-2">
                      <span>
                        {item.quantity} × {item.food.name}
                      </span>
                      <span>
                        KES {(item.food.price * item.quantity).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 space-y-1 rounded-lg bg-neutral-50 p-3 text-xs dark:bg-neutral-900">
                  <div className="flex justify-between text-neutral-500">
                    <span>Restaurant subtotal</span>
                    <span>KES {group.subtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-neutral-500">
                    <span>Tax</span>
                    <span>KES {group.tax.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-neutral-500">
                    <span>Delivery fee</span>
                    <span>KES {group.deliveryFee.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between border-t border-neutral-200 pt-2 font-semibold dark:border-neutral-700">
                    <span>Restaurant total</span>
                    <span>KES {group.total.toLocaleString()}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              placeholder="Coupon code"
              className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
              value={couponCode}
              onChange={(e) => {
                setCouponCode(e.target.value);
                setAppliedDiscount(null);
                setCouponError(null);
              }}
            />
            <button
              onClick={handleApplyCoupon}
              className="rounded-lg border border-primary-600 px-4 py-2 text-sm font-semibold text-primary-600"
            >
              Apply
            </button>
          </div>
          {couponError && <p className="text-xs text-red-600">{couponError}</p>}
          {appliedDiscount !== null && (
            <p className="text-xs text-green-600">
              Coupon applied — KES {appliedDiscount.toLocaleString()} off.
            </p>
          )}

          <div className="space-y-1 border-t border-neutral-200 pt-3 text-sm dark:border-neutral-800">
            <div className="flex justify-between text-neutral-500">
              <span>Subtotal</span>
              <span>KES {subtotal.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-neutral-500">
              <span>Delivery fee</span>
              <span>KES {cart.deliveryFee.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-neutral-500">
              <span>Tax</span>
              <span>KES {cart.tax.toLocaleString()}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-green-600">
                <span>Discount</span>
                <span>-KES {discount.toLocaleString()}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-neutral-200 pt-2 text-base font-semibold dark:border-neutral-800">
              <span>Total</span>
              <span>KES {total.toLocaleString()}</span>
            </div>
          </div>

          <button
            onClick={() => setStep("payment")}
            className="w-full rounded-lg bg-primary-600 py-3 text-sm font-semibold text-white"
          >
            Continue to payment
          </button>
        </div>
      )}

      {step === "payment" && (
        <div className="mt-6 space-y-4">
          <div className="space-y-2">
            {PAYMENT_METHODS.map((method) => (
              <label
                key={method.value}
                className={`block cursor-pointer rounded-lg border p-3 text-sm ${
                  paymentMethod === method.value
                    ? "border-primary-500 bg-primary-50 dark:bg-primary-950/20"
                    : "border-neutral-200 dark:border-neutral-800"
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  className="mr-2"
                  checked={paymentMethod === method.value}
                  disabled={Boolean(method.disabled)}
                  onChange={() => setPaymentMethod(method.value)}
                />
                {method.label}
              </label>
            ))}
          </div>
          <p className="text-xs text-neutral-400">
            Placing your checkout creates one payment for all restaurant orders.
            For M-Pesa, the next screen lets you send a Safaricom STK prompt.
            Payment is marked paid only after the server verifies the callback.
            Card and Stripe payments are not enabled yet.
          </p>

          {orderError && <p className="text-sm text-red-600">{orderError}</p>}

          <button
            onClick={handlePlaceOrder}
            disabled={checkoutMutation.isPending}
            className="w-full rounded-lg bg-primary-600 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {checkoutMutation.isPending
              ? "Placing checkout…"
              : `Place order — KES ${total.toLocaleString()}`}
          </button>
        </div>
      )}
    </section>
  );
}
