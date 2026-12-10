import { StoreEditorView } from "@/app/vendor/(dashboard)/store/editor/view";
import { getTemplate } from "@/lib/themes/templates";
import { requireDemo } from "../../../gate";

export const metadata = { title: "Store editor" };

export default async function DemoStoreEditorPage() {
  const s = await requireDemo("/demo/vendor/store/editor", "vendor");
  return (
    <StoreEditorView
      base="/demo/vendor"
      data={{
        themeId: "demo-theme",
        templateName: getTemplate(s.design.templateKey).name,
        draft: s.design.draft,
        published: s.theme,
        versions: s.design.versions.map((v) => ({ id: v.id, version: v.version, createdAt: v.createdAt })),
      }}
      advanced
      previewUrl="/demo/store?preview=draft"
      liveUrl="/demo/store"
      categories={s.categories.filter((c) => c.isActive).map((c) => ({ slug: c.slug, name: c.name }))}
      editable
    />
  );
}
