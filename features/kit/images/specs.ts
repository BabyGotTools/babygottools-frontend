"use client";

import type { ToolSpec } from "../types";
import { SLUG_COMPONENT } from "./slugs";

/** Every Image tool has its own interface; the slug → component table is in slugs.ts. */
export const SPECS: Record<string, ToolSpec> = Object.fromEntries(Object.entries(SLUG_COMPONENT).map(([slug, component]) => [slug, { kind: "component", component } as ToolSpec]));
