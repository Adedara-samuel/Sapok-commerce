/**
 * The whole demo depends on the visitor's demo pass and private sandbox, so no
 * demo page may be rendered at build time (there is no visitor, and the build
 * must not need the database). Everything under /demo renders per request.
 */
export const dynamic = "force-dynamic";

export default function DemoSectionLayout({ children }: { children: React.ReactNode }) {
  return children;
}
