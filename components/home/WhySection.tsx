import Link from "next/link";

const STEPS = [
  {
    n: "1",
    title: "Your browser downloads the tool",
    body: "The page brings its own code for merging, compressing or formatting. That is the only thing that travels, and it travels to you.",
  },
  {
    n: "2",
    title: "Your file is read where it sits",
    body: "When you drop a file in, this tab reads it from your disk into memory. No copy is sent to us or to anyone else.",
  },
  {
    n: "3",
    title: "The result is saved back to you",
    body: "Download it, and close the tab. Nothing is kept, because nothing ever arrived.",
  },
];

/** How it works, in plain words, with the one exception stated. */
export default function WhySection() {
  return (
    <section className="wrap pt-28" aria-labelledby="how-h">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-x-16 gap-y-10">
        <div>
          <h2 id="how-h" className="font-headline-xl text-headline-xl max-w-[14ch]">
            Your files never leave this tab.
          </h2>
          <p className="mt-5 max-w-md text-body-lg text-on-surface-variant">
            Most free converters upload your document to their servers first. These tools do the work on your own
            computer or phone instead, so a contract or a passport scan stays yours.
          </p>
        </div>

        <ol className="grid gap-0">
          {STEPS.map((s) => (
            <li key={s.n} className="grid grid-cols-[3rem_1fr] gap-4 py-6 border-t border-line first:border-t-0 first:pt-0">
              <span className="font-display text-[34px] leading-none text-tx-faint">{s.n}</span>
              <div>
                <h3 className="text-headline-sm font-medium">{s.title}</h3>
                <p className="mt-1.5 text-body-md text-on-surface-variant max-w-prose">{s.body}</p>
              </div>
            </li>
          ))}
          <li className="mt-2 rounded-2xl bg-surface-container px-5 py-4 text-body-md text-on-surface-variant">
            <span className="font-medium text-on-surface">One exception.</span>{" "}
            <Link href="/tools/online-clipboard" className="link-draw text-on-surface">
              Online Clipboard
            </Link>{" "}
            exists to move text to another device, so it passes through a temporary store that deletes it within
            minutes. Every other tool does all of its work on your device.
          </li>
        </ol>
      </div>
    </section>
  );
}
