import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

type DarajaToken = { access_token: string; expires_in?: string };
type DarajaQueryResponse = {
  ResponseCode?: string;
  ResponseDescription?: string;
  ResultCode?: string | number;
  ResultDesc?: string;
};
type DarajaStkResponse = {
  MerchantRequestID?: string;
  CheckoutRequestID?: string;
  ResponseCode?: string;
  ResponseDescription?: string;
  CustomerMessage?: string;
  errorCode?: string;
  errorMessage?: string;
};

type DarajaCallback = {
  Body?: {
    stkCallback?: {
      MerchantRequestID?: string;
      CheckoutRequestID?: string;
      ResultCode?: number;
      ResultDesc?: string;
      CallbackMetadata?: {
        Item?: Array<{ Name?: string; Value?: string | number }>;
      };
    };
  };
};

@Injectable()
export class MpesaService {
  private readonly logger = new Logger(MpesaService.name);
  private cachedToken?: { value: string; expiresAt: number };

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private setting(name: string, fallback?: string): string {
    const value = this.config.get<string>(name) ?? fallback;
    if (!value)
      throw new ServiceUnavailableException(
        `M-Pesa is not configured (${name})`,
      );
    return value;
  }

  verifyCallbackToken(token: string | undefined): boolean {
    const expected = this.config.get<string>('DARAJA_CALLBACK_TOKEN');
    if (!expected || !token) return false;
    const actualBuffer = Buffer.from(token);
    const expectedBuffer = Buffer.from(expected);
    return (
      actualBuffer.length === expectedBuffer.length &&
      crypto.timingSafeEqual(actualBuffer, expectedBuffer)
    );
  }

  private darajaTimestamp(): string {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Nairobi',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date());
    const values = new Map(parts.map((part) => [part.type, part.value]));
    return `${values.get('year')}${values.get('month')}${values.get('day')}${values.get('hour')}${values.get('minute')}${values.get('second')}`;
  }

  private baseUrl(): string {
    const environment = this.config.get<string>(
      'DARAJA_ENVIRONMENT',
      'sandbox',
    );
    if (environment === 'sandbox') return 'https://sandbox.safaricom.co.ke';
    if (environment === 'production') return 'https://api.safaricom.co.ke';
    throw new ServiceUnavailableException(
      'DARAJA_ENVIRONMENT must be sandbox or production',
    );
  }

  normalizePhone(input: string): string {
    const digits = input.replace(/[\s()+-]/g, '');
    let phone = digits;
    if (/^0[17]\d{8}$/.test(phone)) phone = `254${phone.slice(1)}`;
    if (/^7\d{8}$/.test(phone) || /^1\d{8}$/.test(phone)) phone = `254${phone}`;
    if (!/^254[17]\d{8}$/.test(phone)) {
      throw new BadRequestException(
        'Enter a valid Kenyan Safaricom number, e.g. 0712345678',
      );
    }
    return phone;
  }

  private async accessToken(): Promise<string> {
    if (this.cachedToken && this.cachedToken.expiresAt > Date.now() + 60_000) {
      return this.cachedToken.value;
    }
    const key = this.setting('DARAJA_CONSUMER_KEY');
    const secret = this.setting('DARAJA_CONSUMER_SECRET');
    const authorization = Buffer.from(`${key}:${secret}`).toString('base64');
    const response = await fetch(
      `${this.baseUrl()}/oauth/v1/generate?grant_type=client_credentials`,
      {
        headers: { Authorization: `Basic ${authorization}` },
        signal: AbortSignal.timeout(15_000),
      },
    );
    const payload = (await response.json().catch(() => ({}))) as DarajaToken & {
      errorMessage?: string;
    };
    if (!response.ok || !payload.access_token) {
      this.logger.error(
        `Daraja OAuth failed: ${payload.errorMessage ?? response.status}`,
      );
      throw new BadGatewayException(
        'Could not authenticate with M-Pesa. Please try again.',
      );
    }
    const expiresIn = Math.max(120, Number(payload.expires_in ?? 3600));
    this.cachedToken = {
      value: payload.access_token,
      expiresAt: Date.now() + expiresIn * 1000,
    };
    return payload.access_token;
  }

  async initiateCheckoutPayment(
    userId: string,
    checkoutId: string,
    phoneInput: string,
  ) {
    const phoneNumber = this.normalizePhone(phoneInput);
    const checkout = await this.prisma.checkout.findFirst({
      where: { id: checkoutId, userId },
      include: { payment: true },
    });
    if (!checkout || !checkout.payment)
      throw new NotFoundException('Checkout payment not found');
    const payment = checkout.payment;
    if (payment.method !== 'MPESA')
      throw new BadRequestException('This checkout is not set to M-Pesa');
    if (payment.status === 'PAID')
      throw new ConflictException('This checkout has already been paid');
    if (payment.status === 'PROCESSING') {
      if (!payment.checkoutRequestId) {
        throw new ConflictException(
          'An M-Pesa request is already being prepared. Please wait before retrying.',
        );
      }
      return {
        paymentId: payment.id,
        status: payment.status,
        checkoutRequestId: payment.checkoutRequestId,
        message:
          'An M-Pesa request is already pending. Check your phone and enter your PIN.',
      };
    }

    const shortcode = this.setting('DARAJA_SHORTCODE');
    const passkey = this.setting('DARAJA_PASSKEY');
    const callbackUrl = this.setting('DARAJA_CALLBACK_URL');
    if (!/^https:\/\//i.test(callbackUrl))
      throw new ServiceUnavailableException(
        'DARAJA_CALLBACK_URL must be a public HTTPS URL',
      );

    const timestamp = this.darajaTimestamp();
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString(
      'base64',
    );
    const amount = Number(payment.amount);
    if (!Number.isSafeInteger(amount) || amount < 1)
      throw new BadRequestException('Payment amount must be at least KES 1');
    if (!Number.isInteger(amount)) {
      throw new BadRequestException(
        'M-Pesa requires a whole-KES checkout total. Please create a new checkout and try again.',
      );
    }
    const token = await this.accessToken();
    const claimed = await this.prisma.payment.updateMany({
      where: { id: payment.id, status: { in: ['PENDING', 'FAILED'] } },
      data: {
        status: 'PROCESSING',
        phoneNumber,
        checkoutRequestId: null,
        merchantRequestId: null,
        mpesaReceiptNumber: null,
        providerRef: null,
        resultCode: null,
        resultDescription: 'M-Pesa request is being prepared',
      },
    });
    if (claimed.count === 0) {
      const latest = await this.prisma.payment.findUnique({
        where: { id: payment.id },
      });
      if (latest?.status === 'PROCESSING' && latest.checkoutRequestId) {
        return {
          paymentId: latest.id,
          status: latest.status,
          checkoutRequestId: latest.checkoutRequestId,
          message:
            'An M-Pesa request is already pending. Check your phone and enter your PIN.',
        };
      }
      throw new ConflictException(
        'This payment is already being processed. Please refresh and try again.',
      );
    }

    let response: Response;
    try {
      response = await fetch(
        `${this.baseUrl()}/mpesa/stkpush/v1/processrequest`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            BusinessShortCode: shortcode,
            Password: password,
            Timestamp: timestamp,
            TransactionType: this.config.get<string>(
              'DARAJA_TRANSACTION_TYPE',
              'CustomerPayBillOnline',
            ),
            Amount: amount,
            PartyA: phoneNumber,
            PartyB: shortcode,
            PhoneNumber: phoneNumber,
            CallBackURL: callbackUrl,
            AccountReference: `KM-${checkout.id.replace(/-/g, '').slice(0, 10)}`,
            TransactionDesc: 'KwaMadhe order payment',
          }),
          signal: AbortSignal.timeout(20_000),
        },
      );
    } catch (error) {
      await this.prisma.payment.updateMany({
        where: {
          id: payment.id,
          status: 'PROCESSING',
          checkoutRequestId: null,
        },
        data: {
          status: 'FAILED',
          resultDescription: 'Could not reach M-Pesa. Please retry.',
        },
      });
      this.logger.warn(
        `Daraja STK network error: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      throw new BadGatewayException(
        'Could not reach M-Pesa. Please try again.',
      );
    }
    const result = (await response
      .json()
      .catch(() => ({}))) as DarajaStkResponse;
    if (
      !response.ok ||
      result.ResponseCode !== '0' ||
      !result.CheckoutRequestID
    ) {
      await this.prisma.payment.updateMany({
        where: {
          id: payment.id,
          status: 'PROCESSING',
          checkoutRequestId: null,
        },
        data: {
          status: 'FAILED',
          resultDescription:
            result.errorMessage ??
            result.ResponseDescription ??
            'M-Pesa rejected the request',
        },
      });
      this.logger.warn(
        `Daraja STK initiation rejected: ${result.errorMessage ?? result.ResponseDescription ?? response.status}`,
      );
      throw new BadGatewayException(
        result.errorMessage ??
          result.ResponseDescription ??
          'M-Pesa could not start the payment request',
      );
    }

    const updated = await this.prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: 'PROCESSING',
        checkoutRequestId: result.CheckoutRequestID,
        merchantRequestId: result.MerchantRequestID,
        phoneNumber,
        resultCode: null,
        resultDescription: result.ResponseDescription ?? null,
      },
    });
    return {
      paymentId: updated.id,
      status: updated.status,
      checkoutRequestId: updated.checkoutRequestId,
      customerMessage:
        result.CustomerMessage ??
        'A payment prompt has been sent to your phone. Enter your M-Pesa PIN to complete payment.',
    };
  }

  private async verifySuccessfulStkRequest(
    checkoutRequestId: string,
  ): Promise<boolean> {
    const shortcode = this.setting('DARAJA_SHORTCODE');
    const passkey = this.setting('DARAJA_PASSKEY');
    const timestamp = this.darajaTimestamp();
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString(
      'base64',
    );
    const token = await this.accessToken();
    const response = await fetch(
      `${this.baseUrl()}/mpesa/stkpushquery/v1/query`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          BusinessShortCode: shortcode,
          Password: password,
          Timestamp: timestamp,
          CheckoutRequestID: checkoutRequestId,
        }),
        signal: AbortSignal.timeout(15_000),
      },
    );
    const result = (await response
      .json()
      .catch(() => ({}))) as DarajaQueryResponse;
    return response.ok && String(result.ResultCode) === '0';
  }

  async handleCallback(payload: DarajaCallback) {
    const callback = payload?.Body?.stkCallback;
    if (
      !callback?.CheckoutRequestID ||
      typeof callback.ResultCode !== 'number'
    ) {
      throw new BadRequestException('Invalid M-Pesa callback payload');
    }
    const payment = await this.prisma.payment.findUnique({
      where: { checkoutRequestId: callback.CheckoutRequestID },
    });
    if (!payment) {
      this.logger.warn(
        `Received M-Pesa callback for unknown checkout request ${callback.CheckoutRequestID}`,
      );
      return { accepted: true, matched: false };
    }
    if (payment.status === 'PAID' || payment.status === 'REFUNDED') {
      return { accepted: true, matched: true, duplicate: true };
    }

    const items = callback.CallbackMetadata?.Item ?? [];
    const metadata = new Map(
      items.map((item) => [item.Name ?? '', item.Value]),
    );
    const paidAmount = Number(metadata.get('Amount'));
    const receipt = metadata.get('MpesaReceiptNumber');
    const phone = metadata.get('PhoneNumber');
    const callbackClaimsSuccess = callback.ResultCode === 0;
    const success = callbackClaimsSuccess
      ? await this.verifySuccessfulStkRequest(callback.CheckoutRequestID)
      : false;

    if (callbackClaimsSuccess && !success) {
      this.logger.warn(
        `Daraja STK query has not confirmed success for ${payment.id}; payment remains processing`,
      );
      return { accepted: true, matched: true, verified: false };
    }

    if (
      success &&
      (!Number.isFinite(paidAmount) ||
        paidAmount !== Number(payment.amount) ||
        !receipt)
    ) {
      this.logger.error(
        `M-Pesa callback validation failed for payment ${payment.id}`,
      );
      throw new BadRequestException(
        'M-Pesa callback amount or receipt did not match the payment',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      const update = await tx.payment.updateMany({
        where: { id: payment.id, status: { notIn: ['PAID', 'REFUNDED'] } },
        data: {
          status: success ? 'PAID' : 'FAILED',
          providerRef:
            typeof receipt === 'string' ? receipt : payment.providerRef,
          mpesaReceiptNumber: typeof receipt === 'string' ? receipt : null,
          resultCode: callback.ResultCode,
          resultDescription:
            callback.ResultDesc ?? 'M-Pesa payment result received',
          phoneNumber:
            typeof phone === 'number' ? String(phone) : payment.phoneNumber,
          paidAt: success ? new Date() : null,
        },
      });
      if (update.count && success) {
        const current = await tx.payment.findUnique({
          where: { id: payment.id },
        });
        if (current?.checkoutId) {
          await tx.order.updateMany({
            where: { checkoutId: current.checkoutId, status: 'PENDING' },
            data: { status: 'CONFIRMED' },
          });
        } else if (current?.orderId) {
          await tx.order.updateMany({
            where: { id: current.orderId, status: 'PENDING' },
            data: { status: 'CONFIRMED' },
          });
        }
      }
    });
    return { accepted: true, matched: true };
  }
}
