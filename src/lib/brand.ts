/**
 * Product identity. "Oja" (Ọjà) means "market" in Yoruba: every vendor opens
 * their own market. SAPOK TECH is the company behind it ("Oja by SAPOK").
 * Use these constants rather than hard-coding the name.
 */
export const BRAND = {
  name: "Oja",
  full: "Oja by SAPOK",
  company: "SAPOK TECH",
  website: "https://sapoktech.xyz",
  supportEmail: "sapoktech.c@gmail.com",
  tagline: "Open your market online",
  /** Oja-flavoured names for product areas, used in page headlines. */
  areas: {
    dashboard: "Your Oja",
    payments: "Oja Pay",
    editor: "Oja Studio",
    templates: "Oja Looks",
    delivery: "Oja Dispatch",
    discounts: "Oja Deals",
    reports: "Oja Insights",
    reviews: "Oja Reviews",
    billing: "Oja Plans",
    support: "Oja Help",
    admin: "Oja HQ",
  },
} as const;
