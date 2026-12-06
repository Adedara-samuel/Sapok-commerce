/**
 * Order lifecycle state machine. The single source of truth for which status
 * transitions are permitted — used by the production order service and the demo.
 */

export const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "PROCESSING",
  "PACKAGED",
  "READY_FOR_PICKUP",
  "DISPATCHED",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
  "REJECTED",
  "RETURNED",
] as const;

export type OrderStatusKey = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABEL: Record<OrderStatusKey, string> = {
  PENDING_PAYMENT: "Pending payment",
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  PACKAGED: "Packaged",
  READY_FOR_PICKUP: "Ready for pickup",
  DISPATCHED: "Dispatched",
  IN_TRANSIT: "In transit",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  REJECTED: "Rejected",
  RETURNED: "Returned",
};

export type StatusTone = "neutral" | "info" | "progress" | "success" | "warning" | "danger";

export const ORDER_STATUS_TONE: Record<OrderStatusKey, StatusTone> = {
  PENDING_PAYMENT: "warning",
  CONFIRMED: "info",
  PROCESSING: "progress",
  PACKAGED: "progress",
  READY_FOR_PICKUP: "progress",
  DISPATCHED: "progress",
  IN_TRANSIT: "progress",
  DELIVERED: "success",
  CANCELLED: "neutral",
  REJECTED: "danger",
  RETURNED: "neutral",
};

/**
 * Vendor-initiated transitions. PENDING_PAYMENT → CONFIRMED is driven by verified
 * payment only (never by a vendor click), except for manual-payment orders
 * which the service handles explicitly.
 */
const TRANSITIONS: Record<OrderStatusKey, OrderStatusKey[]> = {
  PENDING_PAYMENT: ["CANCELLED"],
  CONFIRMED: ["PROCESSING", "REJECTED", "CANCELLED"],
  PROCESSING: ["PACKAGED", "READY_FOR_PICKUP", "DISPATCHED", "CANCELLED"],
  PACKAGED: ["READY_FOR_PICKUP", "DISPATCHED", "CANCELLED"],
  READY_FOR_PICKUP: ["DELIVERED", "CANCELLED"],
  DISPATCHED: ["IN_TRANSIT", "DELIVERED", "RETURNED"],
  IN_TRANSIT: ["DELIVERED", "RETURNED"],
  DELIVERED: ["RETURNED"],
  CANCELLED: [],
  REJECTED: [],
  RETURNED: [],
};

export function allowedTransitions(from: OrderStatusKey, fulfilment: "DELIVERY" | "PICKUP" = "DELIVERY") {
  return TRANSITIONS[from].filter((to) => {
    if (fulfilment === "PICKUP" && (to === "DISPATCHED" || to === "IN_TRANSIT")) return false;
    if (fulfilment === "DELIVERY" && to === "READY_FOR_PICKUP") return false;
    return true;
  });
}

export function canTransition(from: OrderStatusKey, to: OrderStatusKey, fulfilment: "DELIVERY" | "PICKUP" = "DELIVERY") {
  return allowedTransitions(from, fulfilment).includes(to);
}

/** Transitions that require a written reason. */
export const REASON_REQUIRED: OrderStatusKey[] = ["REJECTED", "CANCELLED", "RETURNED"];

/** Terminal states release any held stock. */
export const RELEASES_STOCK: OrderStatusKey[] = ["CANCELLED", "REJECTED"];

/** Customer-facing tracking timeline steps (in order). */
export function trackingSteps(fulfilment: "DELIVERY" | "PICKUP"): OrderStatusKey[] {
  return fulfilment === "PICKUP"
    ? ["CONFIRMED", "PROCESSING", "READY_FOR_PICKUP", "DELIVERED"]
    : ["CONFIRMED", "PROCESSING", "DISPATCHED", "IN_TRANSIT", "DELIVERED"];
}

export const ACTION_LABEL: Partial<Record<OrderStatusKey, string>> = {
  PROCESSING: "Start processing",
  PACKAGED: "Mark packaged",
  READY_FOR_PICKUP: "Ready for pickup",
  DISPATCHED: "Dispatch",
  IN_TRANSIT: "Mark in transit",
  DELIVERED: "Mark delivered",
  CANCELLED: "Cancel order",
  REJECTED: "Reject order",
  RETURNED: "Process return",
};
