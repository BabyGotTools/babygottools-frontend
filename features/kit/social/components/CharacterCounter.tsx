"use client";

import { useMemo, useState } from "react";
import { CARD, INPUT, Label } from "../../design/components/ui";
import { LIMITS, countFor, graphemeCount, smsInfo, type Limit } from "../text";

const SAMPLE = "Just shipped our new pricing page 🎉 It took 3 tries and 200 customer interviews to get right. The full story: https://example.com/blog/pricing";

function Row({ limit, count }: { limit: Limit; count: number }) {
  const left = limit.max - count;
  const ratio = Math.min(1, count / limit.max);
  const over = left < 0;
  const near = !over && left <= Math.max(10, limit.max * 0.1);
  const folded = limit.fold !== undefined && count > limit.fold;
  return (
    <li className="py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-body-md text-on-surface">
          {limit.label}
          {limit.note && <span className="block text-label-sm text-tx-faint">{limit.note}</span>}
        </span>
        <span className={`shrink-0 font-mono text-body-sm tabular-nums ${over ? "text-error font-semibold" : "text-on-surface"}`}>
          {count.toLocaleString("en-US")} / {limit.max.toLocaleString("en-US")}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 rounded-full bg-surface-container-high overflow-hidden" aria-hidden="true">
        <div className={`h-full rounded-full ${over ? "bg-error" : near ? "bg-tertiary" : "bg-primary"}`} style={{ width: `${ratio * 100}%` }} />
      </div>
      <p className="mt-1 text-label-sm text-on-surface-variant">
        {over ? `${(-left).toLocaleString("en-US")} over the limit` : `${left.toLocaleString("en-US")} left`}
        {folded && ` · cut off by "see more" after about ${limit.fold} characters`}
      </p>
    </li>
  );
}

/** Live character counts against each platform's limit, counted the way that platform counts. */
export default function SocialCharacterCounter() {
  const [text, setText] = useState(SAMPLE);
  const groups = useMemo(() => {
    const map = new Map<string, { limit: Limit; count: number }[]>();
    for (const l of LIMITS) {
      const rows = map.get(l.group) ?? [];
      rows.push({ limit: l, count: countFor(text, l.counter) });
      map.set(l.group, rows);
    }
    return [...map.entries()];
  }, [text]);
  const sms = useMemo(() => smsInfo(text), [text]);
  const stats = useMemo(() => {
    const words = text.trim() ? text.trim().split(/\s+/u).length : 0;
    return [
      { label: "Characters", value: graphemeCount(text) },
      { label: "Words", value: words },
      { label: "Lines", value: text ? text.split(/\r\n?|\n/).length : 0 },
      { label: "UTF-16 units", value: text.length },
    ];
  }, [text]);

  return (
    <div className="space-y-5">
      <section className={`${CARD} p-5 space-y-3`}>
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="scc-text">Your text</Label>
          <button type="button" className="text-body-sm text-on-surface-variant underline underline-offset-2 min-h-[24px]" onClick={() => setText("")}>
            Clear
          </button>
        </div>
        <textarea id="scc-text" rows={7} className={`${INPUT} h-auto py-3 resize-y`} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or paste a post, caption, bio or title" />
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl bg-surface-container-low px-3 py-2">
              <dt className="text-label-sm text-on-surface-variant">{s.label}</dt>
              <dd className="text-headline-sm text-on-surface tabular-nums">{s.value.toLocaleString("en-US")}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {groups.map(([group, rows]) => (
          <section key={group} className={`${CARD} p-5`} aria-label={group}>
            <h3 className="text-body-lg font-medium text-on-surface">{group}</h3>
            <ul className="divide-y divide-[var(--line)]">
              {rows.map((r) => (
                <Row key={r.limit.id} limit={r.limit} count={r.count} />
              ))}
            </ul>
          </section>
        ))}
        <section className={`${CARD} p-5`} aria-label="SMS">
          <h3 className="text-body-lg font-medium text-on-surface">SMS text message</h3>
          <p className="mt-2 text-body-md text-on-surface">
            <span className="text-headline-sm tabular-nums">{sms.parts}</span> {sms.parts === 1 ? "message" : "messages"}
          </p>
          <p className="mt-1 text-body-sm text-on-surface-variant">
            {sms.encoding === "GSM-7"
              ? `Standard characters: ${sms.units} of ${sms.parts > 1 ? `${sms.parts} × 153` : "160"}.`
              : `Unicode, because of ${sms.unicodeChars.map((c) => `“${c}”`).join(" ")}: ${sms.units} of ${sms.parts > 1 ? `${sms.parts} × 67` : "70"}.`}{" "}
            {sms.parts > 0 && `${sms.remaining} left in this message.`}
          </p>
          <p className="mt-2 text-label-sm text-tx-faint">One emoji or accented letter outside the basic set switches the whole text to Unicode, which fits 70 characters instead of 160.</p>
        </section>
      </div>
    </div>
  );
}
