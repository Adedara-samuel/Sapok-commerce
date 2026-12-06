/**
 * Vendor permission catalog. The server enforces these on every action
 * (src/server/auth/vendor.ts); the UI uses them only to hide navigation.
 */
export const VENDOR_PERMISSIONS = {
  "dashboard.view": "View dashboard & reports",
  "store.manage": "Manage store settings",
  "theme.manage": "Customize storefront & templates",
  "products.view": "View products",
  "products.manage": "Create & edit products",
  "inventory.manage": "Adjust inventory",
  "orders.view": "View orders",
  "orders.manage": "Process orders",
  "orders.refund": "Issue refunds & returns",
  "customers.view": "View customers",
  "discounts.manage": "Manage discounts",
  "delivery.manage": "Manage delivery",
  "payments.manage": "Manage payment settings",
  "staff.manage": "Manage staff & roles",
  "billing.manage": "Manage subscription & billing",
} as const;

export type VendorPermission = keyof typeof VENDOR_PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(VENDOR_PERMISSIONS) as VendorPermission[];

export const DEFAULT_ROLES: { key: string; name: string; permissions: VendorPermission[] }[] = [
  { key: "owner", name: "Store Owner", permissions: ALL_PERMISSIONS },
  {
    key: "manager",
    name: "Store Manager",
    permissions: ALL_PERMISSIONS.filter((p) => p !== "billing.manage" && p !== "payments.manage" && p !== "staff.manage"),
  },
  { key: "inventory", name: "Inventory Manager", permissions: ["dashboard.view", "products.view", "products.manage", "inventory.manage"] },
  { key: "orders", name: "Order Manager", permissions: ["dashboard.view", "orders.view", "orders.manage", "customers.view", "delivery.manage", "products.view"] },
  { key: "support", name: "Customer Support", permissions: ["orders.view", "customers.view", "products.view"] },
  { key: "marketing", name: "Marketing Manager", permissions: ["dashboard.view", "discounts.manage", "theme.manage", "products.view", "customers.view"] },
];

export function hasPermission(perms: readonly string[], p: VendorPermission) {
  return perms.includes(p);
}
