import "server-only";
import { hmacSha512Hex, safeEqual } from "../crypto";
import { Errors } from "../errors";
import type { InitializeInput, InitializeResult, PaymentGateway, RefundResult, VerifiedTransaction } from "./types";

type PaystackEnvelope<T> = { status: boolean; message: string; data: T };

type PaystackTxn = {
  reference: string;
  status: string;
  amount: number;
  currency: string;
  paid_at: string | null;
  channel: string | null;
  gateway_response: string | null;
  customer?: { email?: string };
  authorization?: { authorization_code?: string; reusable?: boolean; last4?: string; brand?: string };
};

/**
 * Paystack adapter (https://paystack.com/docs/api). One instance per credential set:
 * SAPOK's platform key for subscriptions, or a vendor's own key for their sales.
 * Never logs or returns the secret key.
 */
export class PaystackGateway implements PaymentGateway {
  readonly provider = "paystack";

  constructor(
    private readonly secretKey: string,
    private readonly baseUrl = "https://api.paystack.co",
    private readonly fetchImpl: typeof fetch = fetch,
  ) {
    if (!secretKey) throw Errors.integration("Paystack is not configured");
  }

  private async call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method: init.method ?? "GET",
      headers: { Authorization: `Bearer ${this.secretKey}`, "Content-Type": "application/json" },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
    let json: PaystackEnvelope<T> | null = null;
    try {
      json = (await res.json()) as PaystackEnvelope<T>;
    } catch {
      /* non-JSON */
    }
    if (!res.ok || !json?.status) {
      throw Errors.payment(json?.message ? `Payment provider: ${json.message}` : `Payment provider error (HTTP ${res.status})`);
    }
    return json.data;
  }

  private map(t: PaystackTxn): VerifiedTransaction {
    const status = (["success", "failed", "abandoned", "reversed"].includes(t.status) ? t.status : "pending") as VerifiedTransaction["status"];
    return {
      reference: t.reference,
      status,
      amountMinor: t.amount,
      currency: t.currency,
      paidAt: t.paid_at ? new Date(t.paid_at) : null,
      channel: t.channel,
      gatewayResponse: t.gateway_response,
      customerEmail: t.customer?.email ?? null,
      authorization: t.authorization?.authorization_code
        ? { code: t.authorization.authorization_code, reusable: Boolean(t.authorization.reusable), last4: t.authorization.last4 ?? null, brand: t.authorization.brand ?? null }
        : null,
      raw: { reference: t.reference, status: t.status, amount: t.amount, currency: t.currency, channel: t.channel, gateway_response: t.gateway_response, paid_at: t.paid_at },
    };
  }

  async initialize(input: InitializeInput): Promise<InitializeResult> {
    const data = await this.call<{ authorization_url: string; access_code: string; reference: string }>("/transaction/initialize", {
      method: "POST",
      body: {
        email: input.email,
        amount: input.amountMinor,
        currency: input.currency,
        reference: input.reference,
        callback_url: input.callbackUrl,
        metadata: input.metadata,
      },
    });
    return { authorizationUrl: data.authorization_url, accessCode: data.access_code, reference: data.reference };
  }

  async verify(reference: string): Promise<VerifiedTransaction> {
    const data = await this.call<PaystackTxn>(`/transaction/verify/${encodeURIComponent(reference)}`);
    return this.map(data);
  }

  async chargeAuthorization(input: { authorizationCode: string; email: string; amountMinor: number; currency: string; reference: string; metadata?: Record<string, unknown> }) {
    const data = await this.call<PaystackTxn>("/transaction/charge_authorization", {
      method: "POST",
      body: { authorization_code: input.authorizationCode, email: input.email, amount: input.amountMinor, currency: input.currency, reference: input.reference, metadata: input.metadata },
    });
    return this.map(data);
  }

  async refund(input: { reference: string; amountMinor?: number }): Promise<RefundResult> {
    const data = await this.call<{ id: number; status: string }>("/refund", {
      method: "POST",
      body: { transaction: input.reference, ...(input.amountMinor ? { amount: input.amountMinor } : {}) },
    });
    const status = data.status === "processed" ? "processed" : data.status === "failed" ? "failed" : "pending";
    return { status, providerRef: String(data.id), raw: data };
  }

  /** Paystack signs webhooks with HMAC-SHA512 of the raw body using the secret key. */
  verifyWebhook(rawBody: string, signature: string | null) {
    if (!signature) return false;
    return safeEqual(hmacSha512Hex(this.secretKey, rawBody), signature);
  }
}
