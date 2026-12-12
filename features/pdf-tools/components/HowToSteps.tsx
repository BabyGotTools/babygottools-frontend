import type { PdfTool } from "@/data/pdfToolTypes";

/**
 * Stitch 3-step guided workflow with ghost numerals. Copy is derived from
 * the tool's own registry metadata so each page reads concretely rather
 * than with filler text.
 */

const CATEGORY_STEP2: Record<PdfTool["category"], { title: string; desc: (tool: PdfTool) => string }> = {
  convert: {
    title: "Choose Page Setup & Convert",
    desc: (tool) =>
      `Pick the page size, orientation and margins, then run the ${tool.title} engine. Output geometry is applied per document with nothing leaving the tab.`,
  },
  organize: {
    title: "Arrange, Select or Insert Pages",
    desc: () =>
      "Use the thumbnail grid to select, reorder, rotate or remove pages — every action maps to a real structural operation, never a cosmetic overlay.",
  },
  optimize: {
    title: "Tune the Engine Profile",
    desc: () =>
      "Select a processing profile and optional fine-tuning. The engine reports exactly what it changed — no synthetic progress, no placebo outputs.",
  },
  security: {
    title: "Inspect, Then Apply",
    desc: () =>
      "Review the honest inspection report first, choose what to strip or bake, and run the operation. Findings and removals are listed item by item.",
  },
  edit: {
    title: "Place, Preview, Then Save",
    desc: (tool) =>
      `Set up the ${tool.title} options and check the live page preview. Your changes are written into a new copy of the PDF; the original file is never changed.`,
  },
  inspect: {
    title: "Read the Report",
    desc: () =>
      "The document is read on this device and the findings appear right away, page by page. Nothing is changed unless you choose to save an edited copy.",
  },
  export: {
    title: "Pick Export Options & Convert",
    desc: (tool) =>
      `Choose how the ${tool.title} output is structured — modes, ranges and fidelity are set before the run — then convert the document entirely inside your browser.`,
  },
};

export default function HowToSteps({ tool }: { tool: PdfTool }) {
  const step2 = tool.howTo ? { title: tool.howTo.title, desc: () => tool.howTo!.desc } : CATEGORY_STEP2[tool.category];
  const heading = `How to use ${tool.alias ?? tool.title}`;

  return (
    <section className="mt-space-md flex flex-col gap-space-md" aria-label="How to steps">
      <div className="flex flex-col gap-1">
        <h2 className="font-headline-md text-headline-md text-on-surface font-bold tracking-tight">{heading}</h2>
        <p className="font-body-md text-body-md text-on-surface-variant">
          All three happen inside this browser tab. Your file is never uploaded.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-space-md">
        {[
          {
            numeral: "01",
            n: "1",
            tone: "bg-primary-container/20 text-primary",
            title: `Add your ${tool.category === "convert" ? "file" : "PDF"}`,
            desc: "Drop the file in or click to choose it. Your browser opens it from your disk; nothing is sent to a server.",
          },
          {
            numeral: "02",
            n: "2",
            tone: "bg-secondary-container/20 text-secondary",
            title: step2.title,
            desc: step2.desc(tool),
          },
          {
            numeral: "03",
            n: "3",
            tone: "bg-tertiary-container/20 text-tertiary",
            ...(tool.howTo?.step3
              ? tool.howTo.step3
              : tool.category === "inspect"
              ? { title: "Use the findings", desc: "Copy the report, or open the suggested tool to fix what was found. Close the tab and nothing is left behind." }
              : { title: "Download the result", desc: "Save the finished document to your device. Close the tab and nothing is left behind." }),
          },
        ].map((step) => (
          <div
            key={step.numeral}
            className="bg-surface-container-lowest rounded-[18px] p-space-lg shadow-sm flex flex-col gap-3"
          >
            <div className="w-10 h-10 rounded-xl flex items-center justify-center font-display text-[18px] bg-surface-container text-on-surface">
              {step.n}
            </div>
            <h3 className="font-headline-sm text-headline-sm text-on-surface font-semibold">{step.title}</h3>
            <p className="font-body-md text-body-md text-on-surface-variant">{step.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
