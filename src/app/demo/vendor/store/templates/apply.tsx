"use client";

import { Button } from "@/components/ui/button";
import { useAction } from "@/components/app/use-action";
import { demoApplyTemplateAction } from "../../actions";

export function ApplyDemoTemplate({ templateKey }: { templateKey: string }) {
  const { run, pending } = useAction(demoApplyTemplateAction);
  return (
    <Button size="sm" className="mt-2 w-full" loading={pending} onClick={() => run(templateKey)}>
      Use this template
    </Button>
  );
}
