"use client";

import { useEffect, useState } from "react";
import type { DevTool, KitCategory } from "@/data/devToolTypes";
import type { ToolSpec } from "./types";
import TextToolWorkspace from "./workspaces/TextToolWorkspace";

/** Each category's specs load as their own chunk, only when one of its tools opens. */
const LOADERS: Partial<Record<KitCategory, () => Promise<{ SPECS: Record<string, ToolSpec> }>>> = {
  text: () => import("./text/specs"),
};

export default function KitWorkspace({ tool }: { tool: DevTool }) {
  const [spec, setSpec] = useState<ToolSpec | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = tool.kit ? LOADERS[tool.kit] : undefined;
    if (!load) {
      setFailed("This tool is not available yet.");
      return;
    }
    load()
      .then((m) => {
        if (!alive) return;
        const s = m.SPECS[tool.slug];
        if (s) setSpec(s);
        else setFailed("This tool is not available yet.");
      })
      .catch(() => alive && setFailed("The tool failed to load. Check your connection and reload the page."));
    return () => {
      alive = false;
    };
  }, [tool.kit, tool.slug]);

  if (failed) {
    return (
      <p role="alert" className="rounded-[18px] bg-error-container text-on-error-container px-5 py-4">
        {failed}
      </p>
    );
  }
  if (!spec) {
    return <div className="h-80 rounded-[18px] bg-surface-container-low animate-pulse" aria-busy="true" />;
  }
  return <TextToolWorkspace spec={spec} />;
}
