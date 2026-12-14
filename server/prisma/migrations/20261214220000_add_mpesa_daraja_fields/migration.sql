ALTER TABLE "Payment"
  ADD COLUMN "checkoutRequestId" TEXT,
  ADD COLUMN "merchantRequestId" TEXT,
  ADD COLUMN "mpesaReceiptNumber" TEXT,
  ADD COLUMN "resultCode" INTEGER,
  ADD COLUMN "resultDescription" TEXT,
  ADD COLUMN "phoneNumber" TEXT;

CREATE UNIQUE INDEX "Payment_checkoutRequestId_key" ON "Payment"("checkoutRequestId");
CREATE UNIQUE INDEX "Payment_mpesaReceiptNumber_key" ON "Payment"("mpesaReceiptNumber");
