"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/common/Icon";
import type { HeroMetric } from "@/data/devToolTypes";

export const LATENCY_EVENT = "bgt:engine-latency";

/** Small facts beside a tool's title; a "live" metric shows the last real run time. */
export default function HeroMetricsCluster({ metrics }: { metrics: HeroMetric[] }) {
  const [latency, setLatency] = useState<string | null>(null);

  useEffect(() => {
    const onLatency = (e: Event) => {
      const ms = (e as CustomEvent<number>).detail;
      if (typeof ms === "number" && Number.isFinite(ms)) {
        setLatency(`${Math.max(ms, 0).toFixed(2)} ms`);
      }
    };
    window.addEventListener(LATENCY_EVENT, onLatency);
    return () => window.removeEventListener(LATENCY_EVENT, onLatency);
  }, []);

  if (metrics.length === 0) return null;

  return (
    <dl className="flex items-stretch gap-5 self-start lg:self-end rounded-[18px] bg-surface-container-low px-5 py-3.5 shadow-sm">
      {metrics.map((metric, i) => (
        <div key={metric.label} className={i > 0 ? "pl-5 border-l border-line" : ""}>
          <dt className="text-label-sm text-on-surface-variant">{metric.label}</dt>
          <dd className="mt-0.5 flex items-center gap-1 font-mono tabular-nums text-[15px] text-on-surface">
            {metric.lock && <Icon name="lock" size={15} className="text-on-surface-variant" />}
            {metric.live ? (latency ?? metric.value) : metric.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
