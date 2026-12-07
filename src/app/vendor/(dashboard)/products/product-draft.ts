/** Plain (non-client) module: shared by the server pages and the client product form. */

export type UploadedImageDraft = { url: string; publicId?: string | null; alt?: string | null };

export type VariantDraft = {
  id?: string;
  title: string;
  optionValues: Record<string, string>;
  sku: string;
  priceMinor: number | null;
  compareAtMinor: number | null;
  costMinor: number | null;
  trackInventory: boolean;
  allowBackorder: boolean;
  lowStockThreshold: number;
  initialStock: number;
  /** current on-hand for existing variants (read-only in the form) */
  onHand?: number;
};

export type ProductDraft = {
  id: string | null;
  name: string;
  slug: string;
  type: "PHYSICAL" | "DIGITAL" | "SERVICE";
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  shortDescription: string;
  description: string;
  specifications: { label: string; value: string }[];
  categoryId: string | null;
  brandId: string | null;
  tags: string[];
  isFeatured: boolean;
  options: { name: string; values: string[] }[];
  variants: VariantDraft[];
  images: UploadedImageDraft[];
  seoTitle: string;
  seoDescription: string;
  collectionIds: string[];
};

export function blankVariant(title = "Default", optionValues: Record<string, string> = {}): VariantDraft {
  return { title, optionValues, sku: "", priceMinor: null, compareAtMinor: null, costMinor: null, trackInventory: true, allowBackorder: false, lowStockThreshold: 5, initialStock: 0 };
}

export function emptyProductDraft(): ProductDraft {
  return {
    id: null,
    name: "",
    slug: "",
    type: "PHYSICAL",
    status: "DRAFT",
    shortDescription: "",
    description: "",
    specifications: [],
    categoryId: null,
    brandId: null,
    tags: [],
    isFeatured: false,
    options: [],
    variants: [blankVariant()],
    images: [],
    seoTitle: "",
    seoDescription: "",
    collectionIds: [],
  };
}
