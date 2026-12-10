import * as A from "./kit-actions";
import type { VendorActions, VendorKit } from "@/components/app/vendor-kit";

/** The live demo's kit: the same dashboard screens, wired to sandbox actions under /demo/vendor. */
export const demoVendorKit: VendorKit = {
  base: "/demo/vendor",
  demo: true,
  // Same names and inputs as the real actions; results carry the same data shapes the screens read.
  actions: { ...A } as unknown as VendorActions,
};
