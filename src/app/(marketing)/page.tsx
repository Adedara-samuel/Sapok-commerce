import { MarketingSections } from "./sections";

/** Plans and prices come from the database: refresh the cached page every 5 minutes (not frozen at build time). */
export const revalidate = 300;

export const metadata = {
  title: { absolute: "Oja by SAPOK · Open your market online" },
  description: "Your own beautiful online store with products, orders, delivery, reviews and payments straight into your own Paystack account. Modern and classic templates for every industry. By SAPOK TECH.",
};

export default function HomePage() {
  return <MarketingSections show={["hero", "trust", "templates", "featuresTeaser", "steps", "pricingTeaser", "cta"]} />;
}
