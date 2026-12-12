"use client";

import { useEffect, useState, type ComponentType } from "react";
import type { DevTool, KitCategory } from "@/data/devToolTypes";
import type { ToolSpec } from "./types";
import TextToolWorkspace from "./workspaces/TextToolWorkspace";
import FormWorkspace from "./workspaces/FormWorkspace";

type SpecModule = { SPECS: Record<string, ToolSpec> };
type ComponentModule = { COMPONENTS: Record<string, () => Promise<{ default: ComponentType }>> };

/** Each category's specs load as their own chunk, only when one of its tools opens. */
const LOADERS: Partial<Record<KitCategory, () => Promise<SpecModule>>> = {
  text: () => import("./text/specs"),
  utilities: () => import("./utilities/specs"),
  developer: () => import("./developer/specs"),
  data: () => import("./data/specs"),
  security: () => import("./security/specs"),
  design: () => import("./design/specs"),
  business: () => import("./business/specs"),
  social: () => import("./social/specs"),
  files: () => import("./files/specs"),
  images: () => import("./images/specs"),
};

/** Custom-interface tools (stopwatch, keypad calculator…), one chunk per component. */
const COMPONENT_LOADERS: Partial<Record<KitCategory, () => Promise<ComponentModule>>> = {
  utilities: () => import("./utilities/components"),
  developer: () => import("./developer/components"),
  data: () => import("./data/components"),
  security: () => import("./security/components"),
  design: () => import("./design/components"),
  business: () => import("./business/components"),
  social: () => import("./social/components"),
  files: () => import("./files/components"),
  images: () => import("./images/components"),
};

export default function KitWorkspace({ tool }: { tool: DevTool }) {
  const [spec, setSpec] = useState<ToolSpec | null>(null);
  const [Custom, setCustom] = useState<ComponentType | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = tool.kit ? LOADERS[tool.kit] : undefined;
    if (!load) {
      setFailed("This tool is not available yet.");
      return;
    }
    (async () => {
      const m = await load();
      const s = m.SPECS[tool.slug];
      if (!s) throw new Error("missing");
      if (s.kind === "component") {
        const cm = await COMPONENT_LOADERS[tool.kit!]?.();
        const loadComp = cm?.COMPONENTS[s.component];
        if (!loadComp) throw new Error("missing");
        const C = (await loadComp()).default;
        if (alive) setCustom(() => C);
      }
      if (alive) setSpec(s);
    })().catch((e) =>
      alive &&
      setFailed(
        e instanceof Error && e.message === "missing"
          ? "This tool is not available yet."
          : "The tool failed to load. Check your connection and reload the page."
      )
    );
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
  if (!spec || (spec.kind === "component" && !Custom)) {
    return <div className="h-80 rounded-[18px] bg-surface-container-low animate-pulse" aria-busy="true" />;
  }
  /* data-tool-ready lets automated checks know the workspace has loaded, whatever it contains. */
  return (
    <div data-tool-ready="">
      {spec.kind === "form" ? (
        <FormWorkspace spec={spec} />
      ) : spec.kind === "component" && Custom ? (
        <Custom />
      ) : (
        <TextToolWorkspace spec={spec as Extract<ToolSpec, { kind: "text" }>} />
      )}
    </div>
  );
}
