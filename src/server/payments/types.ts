/**
 * Provider-neutral payment gateway contract. Paystack is the first adapter;
 * others (Flutterwave, Stripe, …) implement the same interface.
 */
export type InitializeInput = {
  email: string;
  amountMinor: number;
  currency: string;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
};

export type InitializeResult = { authorizationUrl: string; accessCode?: string; reference: string };

export type VerifiedTransaction = {
  reference: string;
  status: "success" | "failed" | "abandoned" | "pending" | "reversed";
  amountMinor: number;
  currency: string;
  paidAt: Date | null;
  channel: string | null;
  gatewayResponse: string | null;
  customerEmail: string | null;
  authorization: { code: string; reusable: boolean; last4: string | null; brand: string | null } | null;
  raw: unknown;
};

export type RefundResult = { status: "pending" | "processed" | "failed"; providerRef: string | null; raw: unknown };

export interface PaymentGateway {
  readonly provider: string;
  initialize(input: InitializeInput): Promise<InitializeResult>;
  verify(reference: string): Promise<VerifiedTransaction>;
  chargeAuthorization(input: { authorizationCode: string; email: string; amountMinor: number; currency: string; reference: string; metadata?: Record<string, unknown> }): Promise<VerifiedTransaction>;
  refund(input: { reference: string; amountMinor?: number }): Promise<RefundResult>;
  verifyWebhook(rawBody: string, signature: string | null): boolean;
}
