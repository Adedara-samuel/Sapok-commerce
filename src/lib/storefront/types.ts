/**
 * Data contract between storefront UI and its data source. Production
 * (PostgreSQL) and the isolated demo (in-memory fixtures) both implement
 * StorefrontRepo, so the same storefront components render either.
 */
import type { ThemeConfig } from "../themes/schema";
import type { OrderStatusKey } from "../order-status";

export type StoreInfo = {
  name: string;
  tagline: string | null;
  description: string | null;
  logoUrl: string | null;
  faviconUrl: string | null;
  currency: string;
  contactEmail: string | null;
  contactPhone: string | null;
  whatsapp: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  socialLinks: Partial<Record<"instagram" | "facebook" | "x" | "tiktok" | "youtube", string>>;
  businessHours: { day: string; open: string; close: string; closed: boolean }[];
  policies: StorePolicies;
  seoTitle: string | null;
  seoDescription: string | null;
  taxRateBps: number;
  taxInclusive: boolean;
};

export type StorePolicies = {
  about?: string;
  faq?: { q: string; a: string }[];
  privacy?: string;
  terms?: string;
  shipping?: string;
  returns?: string;
};

/** Per-request rendering context. */
export type StoreContext = {
  /** prefix for storefront links: "" on a store host, "/store/<label>" for app-host preview, "/demo/store" for demo */
  basePath: string;
  /** storefront API base, e.g. "/api/storefront/<site>" or "/api/demo/store" */
  apiBase: string;
  isDemo: boolean;
  isPreview: boolean;
  /** showing the vendor's unpublished draft (vendor-only) */
  isDraft?: boolean;
  canonicalOrigin: string | null;
  store: StoreInfo;
  theme: ThemeConfig;
  customer: { id: string; name: string; email: string } | null;
  paymentsReady: boolean;
  /** Plan features that change what the storefront shows */
  features: { reviews: boolean; googleSignIn: boolean; whatsappUpdates: boolean };
};

export type ProductCardData = {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  category: string | null;
  image: string | null;
  hoverImage: string | null;
  priceMinor: number;
  maxPriceMinor: number;
  compareAtMinor: number | null;
  inStock: boolean;
  lowStock: boolean;
  isNew: boolean;
  defaultVariantId: string | null;
  hasVariants: boolean;
  shortDescription: string | null;
  specsPreview: { label: string; value: string }[];
  /** Published verified-buyer reviews (null when the store has none or reviews are off) */
  rating: { average: number; count: number } | null;
  /** Units sold in paid orders (real count; 0 shows nothing) */
  sold: number;
  /** Units left across variants when stock is tracked and low (null = not shown) */
  stockLeft: number | null;
};

export type VariantData = {
  id: string;
  title: string;
  optionValues: Record<string, string>;
  priceMinor: number;
  compareAtMinor: number | null;
  /** null when inventory is not tracked */
  available: number | null;
  allowBackorder: boolean;
  sku: string | null;
};

export type ProductDetailData = ProductCardData & {
  description: string | null;
  images: { url: string; alt: string | null }[];
  specifications: { label: string; value: string }[];
  options: { name: string; values: string[] }[];
  variants: VariantData[];
  tags: string[];
  categorySlug: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  videoUrl: string | null;
  type: "PHYSICAL" | "DIGITAL" | "SERVICE";
};

export type CategoryData = { id: string; name: string; slug: string; imageUrl: string | null; parentId: string | null; productCount: number };
export type BrandData = { id: string; name: string; slug: string; logoUrl: string | null };

export type ProductQuery = {
  q?: string;
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  onSale?: boolean;
  sort?: "featured" | "newest" | "price-asc" | "price-desc" | "name";
  page?: number;
  pageSize?: number;
};

export type ProductPage = { items: ProductCardData[]; total: number; page: number; pageSize: number };

export type CartLine = {
  variantId: string;
  productId: string;
  slug: string;
  productName: string;
  variantTitle: string | null;
  image: string | null;
  unitPriceMinor: number;
  compareAtMinor: number | null;
  quantity: number;
  lineTotalMinor: number;
  available: number | null;
  issue: string | null;
};

export type CartView = {
  items: CartLine[];
  itemCount: number;
  subtotalMinor: number;
  discountMinor: number;
  couponCode: string | null;
  couponError: string | null;
  currency: string;
};

export type DeliveryOption = {
  id: string;
  name: string;
  type: "DELIVERY" | "PICKUP";
  description: string | null;
  feeMinor: number | null;
  etaLabel: string | null;
  pickupAddress: string | null;
  available: boolean;
  reason?: string;
};

export type AddressData = {
  id: string;
  label: string | null;
  recipient: string;
  phone: string;
  line1: string;
  line2: string | null;
  area: string | null;
  city: string;
  state: string;
  landmark: string | null;
  instructions: string | null;
  isDefault: boolean;
};

export type OrderSummary = {
  id: string;
  orderNumber: string;
  status: OrderStatusKey;
  paymentStatus: string;
  totalMinor: number;
  currency: string;
  itemCount: number;
  placedAt: string;
  trackingToken: string;
  firstImage: string | null;
};

export type TimelineEvent = { status: OrderStatusKey; at: string; note: string | null };

export type OrderDetail = OrderSummary & {
  items: { name: string; variantTitle: string | null; quantity: number; unitPriceMinor: number; lineTotalMinor: number; image: string | null }[];
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  taxMinor: number;
  fulfilment: "DELIVERY" | "PICKUP";
  shippingAddress: Partial<AddressData> | null;
  timeline: TimelineEvent[];
  shipment: { carrier: string | null; trackingRef: string | null; riderName: string | null; riderPhone: string | null; notes: string | null; dispatchedAt: string | null; deliveredAt: string | null } | null;
  customerName: string;
};

export type ReviewData = {
  id: string;
  rating: number;
  title: string | null;
  body: string;
  authorName: string;
  createdAt: string;
  vendorReply: string | null;
  repliedAt: string | null;
};

export type ReviewSummary = { average: number; count: number; /** index 0 = 5 stars … index 4 = 1 star */ distribution: number[] };

export type ReviewPage = { summary: ReviewSummary; items: ReviewData[]; total: number; page: number; pageSize: number };

/** Whether the signed-in shopper may review a product (verified purchase rule). */
export type ReviewEligibility =
  | { status: "signed_out" }
  | { status: "not_purchased" }
  | { status: "eligible" }
  | { status: "reviewed"; review: ReviewData };

export interface StorefrontRepo {
  reviews(productId: string, page?: number): Promise<ReviewPage>;
  categories(): Promise<CategoryData[]>;
  brands(): Promise<BrandData[]>;
  sectionProducts(source: "featured" | "newest" | "bestsellers" | "on-sale" | "category", limit: number, categorySlug?: string): Promise<ProductCardData[]>;
  searchProducts(q: ProductQuery): Promise<ProductPage>;
  product(slug: string): Promise<ProductDetailData | null>;
  related(productId: string, limit: number): Promise<ProductCardData[]>;
  priceBounds(): Promise<{ min: number; max: number }>;
}
