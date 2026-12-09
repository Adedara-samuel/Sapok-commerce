# WhatsApp order updates (Meta WhatsApp Cloud API)

Oja sends shoppers WhatsApp messages when their order is **paid**, **dispatched** and **delivered**, and
sends vendors their **plan renewal reminder**. Messages go out from SAPOK TECH's WhatsApp Business
number, on behalf of each store (the store name is in every message).

**Who gets messages**
- Shoppers who tick *"Send me order updates on WhatsApp"* at checkout. The box starts unticked.
  Messages go to the phone number on the delivery address.
- Only stores whose plan includes **WhatsApp order updates** (Business and up) and whose owner left
  the switch on in **Store settings → WhatsApp order updates**.
- Never anyone who replied **STOP** (they can reply **START** to resume).

Email notifications keep working whether or not WhatsApp is set up.

---

## 1. Meta Business account (do this first: verification takes days)

1. Go to **business.facebook.com** → create a business portfolio for **SAPOK TECH**.
2. **Settings → Business info → Start verification.** Upload your CAC certificate and a utility bill
   or bank statement in the company name. Approval usually takes 1–5 working days.

## 2. WhatsApp app and phone number

1. Go to **developers.facebook.com** → **My Apps → Create app** → type **Business** → name it **Oja** →
   connect it to the SAPOK TECH business portfolio.
2. In the app, **Add product → WhatsApp → Set up**.
3. **WhatsApp → API setup → Add phone number.** Use a number that is **not** active on the normal
   WhatsApp or WhatsApp Business app (a new SIM is easiest). Display name: **Oja by SAPOK**.
   Verify it by SMS or call.
4. Copy the **Phone number ID** (not the phone number) into `WHATSAPP_PHONE_NUMBER_ID`.

## 3. Permanent access token

The token shown on the API setup page expires after 24 hours. Create a permanent one:

1. **Business settings → Users → System users → Add** → name `oja-server`, role **Admin**.
2. **Assign assets** → your app (Full control) and your WhatsApp account (Full control).
3. **Generate new token** → choose the Oja app → expiry **Never** → permissions
   `whatsapp_business_messaging` and `whatsapp_business_management`.
4. Copy it into `WHATSAPP_API_TOKEN`. It's a secret: store it only in Vercel's environment variables.

## 4. Message templates (create each one exactly)

**WhatsApp Manager → Message templates → Create template.** For each template: category
**Utility**, language **English** (code `en`, matching `WHATSAPP_TEMPLATE_LANG`), the **name**
below, and the **body** below. When asked for samples, use the examples. Approval is usually quick.

| Name | Body (copy exactly) | Sample values |
|---|---|---|
| `oja_order_confirmed` | `Hi {{1}}, thank you for your order {{2}} from {{3}}. We've received your payment of {{4}}. Track your order here: {{5}}` | Ada · SAP-1042 · Ada's Closet · ₦32,000 · https://adas-closet.sapoktech.xyz/track/abc123 |
| `oja_order_dispatched` | `Good news {{1}}! Your order {{2}} from {{3}} is on its way. {{4}} Track it here: {{5}}` | Ada · SAP-1042 · Ada's Closet · Your rider is Musa (0803 000 0000). · https://adas-closet.sapoktech.xyz/track/abc123 |
| `oja_order_delivered` | `Hi {{1}}, your order {{2}} from {{3}} has been delivered. Thank you for shopping with us! Questions? Reply to this message or visit {{4}}` | Ada · SAP-1042 · Ada's Closet · https://adas-closet.sapoktech.xyz |
| `oja_plan_renewal` | `Hi {{1}}, your Oja {{2}} plan for {{3}} renews on {{4}}. Renew or manage your plan here: {{5}}` | Tunde · Business · Ada's Closet · 31 Mar 2027 · https://oja.sapoktech.xyz/vendor/billing |

The names and bodies also live in `src/server/notifications/whatsapp.ts` (`WA_TEMPLATES`). If you
change wording in Meta, change it there too.

## 5. Webhook (delivery receipts and STOP replies)

1. Make up a random string for `WHATSAPP_VERIFY_TOKEN` (e.g. `openssl rand -hex 16`).
2. Copy **App settings → Basic → App secret** into `WHATSAPP_APP_SECRET`.
3. Deploy with these set, then in the app go to **WhatsApp → Configuration → Webhook → Edit**:
   - Callback URL: `https://oja.sapoktech.xyz/api/webhooks/whatsapp`
   - Verify token: the same `WHATSAPP_VERIFY_TOKEN`
4. Under **Webhook fields**, subscribe to **messages**.

## 6. Turn it on

1. Set in Vercel: `WHATSAPP_PROVIDER=meta`, `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`,
   `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` (and `WHATSAPP_TEMPLATE_LANG=en`). Redeploy.
2. **Oja HQ → Settings → Notifications → WhatsApp notifications: on.**
3. **Oja HQ → Settings → Integrations** should show WhatsApp as connected.
4. Test: on a Business-plan store, place an order with the WhatsApp box ticked using your own phone
   on the delivery address, then mark it dispatched and delivered. The store owner sees each message
   and its status (Sent / Read / Failed) under **Store settings → WhatsApp order updates**.

## Costs

Meta charges per conversation. Order updates are **utility** conversations, billed in naira at Meta's
current Nigeria rate. Add a payment method in **WhatsApp Manager → Payment settings**.
Each message can be traced in the Notification log (and on the vendor's settings card).

## Troubleshooting

| Shown on the log | Meaning |
|---|---|
| `Template name does not exist in the translation` (code 132001) | The template isn't approved yet, or its name or language doesn't match. |
| `Recipient phone number not in allowed list` (code 131030) | The app is still in development mode: add the test number in API setup, or complete business verification. |
| `Skipped · Recipient replied STOP` | The shopper opted out. They can reply START. |
| `Skipped · WhatsApp provider not configured` | The `WHATSAPP_*` variables aren't set on this deployment. |
