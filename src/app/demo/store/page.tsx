import { Sections } from "@/components/storefront/sections";
import { demoStore } from "./context";

export default async function DemoStoreHome() {
  const { ctx, repo } = await demoStore("/");
  return <Sections ctx={ctx} repo={repo} sections={ctx.theme.sections} />;
}
