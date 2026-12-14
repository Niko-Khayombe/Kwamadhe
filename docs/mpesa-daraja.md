# M-Pesa Daraja STK Push

KwaMadhe supports Safaricom Daraja M-Pesa Express (STK Push) for combined checkout payments. Start with a Daraja sandbox app; production payments remain disabled until Safaricom production credentials and callback configuration have been approved and tested.

Configure these server environment variables (never commit real values):

- `DARAJA_ENVIRONMENT=sandbox` (use `production` only after go-live approval)
- `DARAJA_CONSUMER_KEY` and `DARAJA_CONSUMER_SECRET` from your Daraja app
- `DARAJA_SHORTCODE` and `DARAJA_PASSKEY` from the selected M-Pesa Express product
- `DARAJA_CALLBACK_TOKEN` as a long random secret, for example generated with `openssl rand -hex 32`
- `DARAJA_CALLBACK_URL` as the public HTTPS callback URL, including the same token as a query parameter: `https://YOUR_API_DOMAIN/api/payments/mpesa/callback?token=YOUR_RANDOM_SECRET`
- `DARAJA_TRANSACTION_TYPE=CustomerPayBillOnline` for a PayBill shortcode (`CustomerBuyGoodsOnline` is for a configured Till)

The callback token in the URL must match `DARAJA_CALLBACK_TOKEN`. Configure the same values in the backend hosting environment, then redeploy. The callback URL must be reachable publicly over HTTPS; localhost URLs cannot receive Safaricom callbacks. The backend correlates callbacks to the stored Daraja CheckoutRequestID and checks successful callbacks using the Daraja STK Query API before confirming orders.

For M-Pesa, each restaurant order is rounded to a whole KES amount so Daraja receives an integer amount; the small rounding difference is included in the order tax total, keeping the checkout, restaurant orders, and payment totals consistent. The checkout page sends the STK prompt to the supplied Kenyan Safaricom number. Customers must complete the prompt on their phone. A payment is not considered paid based only on the browser response or on an unverified callback. If a network timeout makes the initiation result uncertain, the payment stays processing to prevent a duplicate STK charge and needs reconciliation.
