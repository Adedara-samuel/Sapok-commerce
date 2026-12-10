/** Default email templates. Placeholders are {{name}}; values are HTML-escaped at render time. */
export const TEMPLATES = {
  vendor_invitation: {
    subject: "You're invited to run {{storeName}} on Oja",
    body: "Hello {{ownerName}},\n\nSAPOK TECH has created an online store for {{storeName}}. Your store address is {{storeUrl}}.\n\nActivate your account to set your password and start setting up your store. This invitation expires in {{expiresHours}} hours.",
  },
  staff_invitation: {
    subject: "Join {{storeName}} on Oja",
    body: "Hello {{name}},\n\n{{inviter}} has invited you to help manage {{storeName}} as {{roleName}}.\n\nAccept the invitation to create your password. This link expires in {{expiresHours}} hours.",
  },
  password_reset: {
    subject: "Reset your password",
    body: "Hello {{name}},\n\nWe received a request to reset your password. The link below expires in 60 minutes. If you did not request this, you can safely ignore this email.",
  },
  email_verification: {
    subject: "Verify your email for {{storeName}}",
    body: "Hello {{name}},\n\nPlease confirm your email address to secure your account.",
  },
  customer_welcome: {
    subject: "Welcome to {{storeName}}",
    body: "Hello {{name}},\n\nYour account at {{storeName}} is ready. You can track orders and manage your addresses from your account.",
  },
  vendor_registered: {
    subject: "New vendor created: {{storeName}}",
    body: "{{storeName}} ({{storeUrl}}) was created by {{actor}} and is in {{status}} status.",
  },
  demo_request: {
    subject: "New demo request: {{businessName}}",
    body: "{{name}} ({{email}}, {{phone}}) from {{businessName}} ({{category}}) asked for a demo.\n\nPreferred time: {{preferred}}\nExpected monthly orders: {{monthlyOrders}}\n\n{{message}}",
  },
  demo_request_received: {
    subject: "We received your Oja demo request",
    body: "Hello {{name}},\n\nThanks for your interest in Oja. A member of the SAPOK TECH team will contact you within one business day to confirm your demo{{preferredLine}}.\n\nIn the meantime you can explore the live demo store at any time.",
  },
  demo_pass_paid: {
    subject: "Your Oja live demo is unlocked",
    body: "Hello {{name}},\n\nThanks for your payment of {{amount}}. Your access to the Oja live demo is active until {{until}}.\n\nExplore the demo as a store owner, a SAPOK administrator and a shopper. When you're ready for your own store, reply to this email or book a demo with our team.\n\nPayment reference: {{reference}}",
  },
  demo_pass_granted: {
    subject: "Your Oja live demo is ready",
    body: "Hello {{name}},\n\nThanks for your payment. Your access to the Oja live demo is active until {{until}}.\n\nOpen the demo with the button below. The link is personal to you, so please don't share it. You can use it on your phone and your computer.\n\nExplore the demo as a store owner, a SAPOK administrator and a shopper. When you're ready for your own store, reply to this email.\n\nReference: {{reference}}",
  },
  subscription_payment: {
    subject: "Payment received — {{planName}}",
    body: "Hello {{ownerName}},\n\nWe received your payment of {{amount}} for the {{planName}} plan ({{interval}}). Your license is active until {{periodEnd}}.\n\nReceipt: {{receiptNumber}}",
  },
  subscription_reminder: {
    subject: "Your Oja plan renews in {{days}} days",
    body: "Hello {{ownerName}},\n\nYour {{planName}} plan for {{storeName}} expires on {{periodEnd}}. Renew from your billing page to keep your store online.",
  },
  subscription_failed: {
    subject: "Action needed: subscription payment failed",
    body: "Hello {{ownerName}},\n\nWe couldn't process the renewal for {{storeName}} ({{reason}}). Your store stays online during the {{graceDays}}-day grace period. Please update your payment from the billing page.",
  },
  license_expired: {
    subject: "Your store is offline: subscription expired",
    body: "Hello {{ownerName}},\n\nThe subscription for {{storeName}} has expired and your storefront is temporarily unavailable. Your products, orders and customers are safe. Renew any time to go back online.",
  },
  new_order_vendor: {
    subject: "New order {{orderNumber}} — {{total}}",
    body: "You have a new paid order {{orderNumber}} from {{customerName}} for {{total}} ({{itemCount}} items).",
  },
  order_confirmation: {
    subject: "Order {{orderNumber}} confirmed",
    body: "Hello {{name}},\n\nThank you for shopping with {{storeName}}. Your payment of {{total}} was received and your order {{orderNumber}} is confirmed.",
  },
  order_dispatched: {
    subject: "Order {{orderNumber}} is on its way",
    body: "Hello {{name}},\n\nYour order {{orderNumber}} from {{storeName}} has been dispatched. {{riderInfo}}",
  },
  order_delivered: {
    subject: "Order {{orderNumber}} delivered",
    body: "Hello {{name}},\n\nYour order {{orderNumber}} from {{storeName}} has been delivered. Thank you for shopping with us!",
  },
  order_status: {
    subject: "Order {{orderNumber}}: {{status}}",
    body: "Hello {{name}},\n\nYour order {{orderNumber}} from {{storeName}} is now {{status}}. {{note}}",
  },
} as const;

export type TemplateKey = keyof typeof TEMPLATES;
