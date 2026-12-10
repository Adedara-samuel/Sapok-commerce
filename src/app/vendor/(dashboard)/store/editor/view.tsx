import Link from "next/link";
import type { ThemeConfig } from "@/lib/themes/schema";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui/primitives";
import { StoreEditor } from "./editor";

export type EditorData = {
  themeId: string;
  templateName: string;
  draft: ThemeConfig;
  published: ThemeConfig | null;
  versions: { id: string; version: number; createdAt: string }[];
};

export function StoreEditorView({ base, data, advanced, previewUrl, liveUrl, categories, editable }: { base: string; data: EditorData | null; advanced: boolean; previewUrl: string; liveUrl: string | null; categories: { slug: string; name: string }[]; editable: boolean }) {
  if (!data)
    return (
      <Card>
        <EmptyState
          title="No template selected"
          description="Choose a template to start designing your store."
          action={
            <Button asChild>
              <Link href={`${base}/store/templates`}>Browse templates</Link>
            </Button>
          }
        />
      </Card>
    );
  return (
    <>
      <PageHeader title="Oja Studio" description="Design your storefront. Changes stay in your draft until you publish." />
      {!editable && (
        <Notice tone="warning" className="mb-4">
          Your subscription isn&apos;t active. You can look around, but saving and publishing are disabled.
        </Notice>
      )}
      <StoreEditor
        themeId={data.themeId}
        templateName={data.templateName}
        initial={data.draft}
        published={data.published}
        advanced={advanced}
        previewUrl={previewUrl}
        liveUrl={liveUrl}
        versions={data.versions}
        categories={categories}
        canPublish={editable}
      />
    </>
  );
}
