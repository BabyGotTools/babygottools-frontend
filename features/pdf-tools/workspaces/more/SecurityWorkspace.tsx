"use client";

/** Password tools: protect, unlock, change password and restrict. qpdf (WASM) does the encryption in the tab. */
import { useEffect, useState, type ReactNode } from "react";
import type { PdfTool } from "@/data/pdfToolTypes";
import Icon from "@/components/common/Icon";
import PdfWorkspaceGrid from "../../components/PdfWorkspaceGrid";
import PdfDropzone from "../../components/PdfDropzone";
import FileInspectorCard from "../../components/FileInspectorCard";
import ResultCard from "../../components/ResultCard";
import RunBar from "../../components/RunBar";
import { Accordion, SegmentedControl, SelectField, ToggleRow } from "../../components/PdfControls";
import { usePdfJob } from "../../components/usePdfJob";
import { baseNameOf } from "../../engines/convertShared";
import { getToolkit } from "../../engines/pdfStudio";
import * as sec from "../../engines/security";
import { Notice, PANEL, useOnePdf } from "./shared";

const LABEL = "font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider font-semibold";
const FIELD = "bg-surface-container-lowest rounded-md px-2.5 py-1.5 text-label-sm font-label-sm text-on-surface focus:outline-none focus:ring-1 focus:ring-primary shadow-sm min-h-[38px] w-full";

function PasswordField({ label, value, onChange, autoComplete = "new-password", hint, strength }: { label: string; value: string; onChange: (v: string) => void; autoComplete?: string; hint?: string; strength?: boolean }) {
  const [show, setShow] = useState(false);
  const s = sec.passwordStrength(value);
  const tone = ["bg-error", "bg-error", "bg-tertiary", "bg-primary", "bg-primary"][s.score];
  return (
    <label className="flex flex-col gap-1 min-w-0">
      <span className={LABEL}>{label}</span>
      <span className="relative flex items-center">
        <input type={show ? "text" : "password"} value={value} autoComplete={autoComplete} spellCheck={false} onChange={(e) => onChange(e.target.value)} className={`${FIELD} pr-11 font-mono`} />
        <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-1 h-8 w-8 rounded-full inline-flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low" aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}>
          <Icon name={show ? "visibility_off" : "visibility"} size={18} />
        </button>
      </span>
      {strength && value && (
        <span className="flex items-center gap-2">
          <span className="flex gap-1 flex-1" aria-hidden="true">
            {[1, 2, 3, 4].map((i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= Math.max(1, s.score) ? tone : "bg-surface-container-high"}`} />
            ))}
          </span>
          <span className="text-label-sm font-label-sm text-on-surface-variant whitespace-nowrap">{s.label}</span>
        </span>
      )}
      {hint && <span className="text-label-sm font-label-sm text-outline">{hint}</span>}
    </label>
  );
}

function PermissionFields({ value, onChange }: { value: sec.PermissionChoice; onChange: (v: sec.PermissionChoice) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <SelectField label="Printing" value={value.print} onChange={(v) => onChange({ ...value, print: v as sec.PermissionChoice["print"] })} options={[{ value: "full", label: "Allowed" }, { value: "low", label: "Low quality only" }, { value: "none", label: "Not allowed" }]} />
      <SelectField
        label="Changes"
        value={value.edit}
        onChange={(v) => onChange({ ...value, edit: v as sec.PermissionChoice["edit"] })}
        options={[
          { value: "all", label: "Any change" },
          { value: "annotate", label: "Comments and form filling" },
          { value: "form", label: "Form filling only" },
          { value: "assembly", label: "Reorder, insert and rotate pages only" },
          { value: "none", label: "No changes" },
        ]}
      />
      <ToggleRow checked={value.copy} onChange={(copy) => onChange({ ...value, copy })} label="Allow copying text and images" hint="Screen readers can always read the text" />
    </div>
  );
}

const STRENGTH = [
  { value: 256, label: "AES-256", hint: "Strongest. Acrobat 9 and later, all current apps" },
  { value: 128, label: "AES-128", hint: "For older PDF readers" },
];

/** What protection the loaded file has. */
function useLockState(bytes: Uint8Array | null) {
  const [state, setState] = useState<sec.LockState | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let on = true;
    setState(null);
    setErr(null);
    if (!bytes) return;
    (async () => {
      try {
        const s = await sec.lockState(await getToolkit(), bytes);
        if (on) setState(s);
      } catch (e) {
        if (on) setErr(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      on = false;
    };
  }, [bytes]);
  return { state, err };
}

function StateBadge({ state }: { state: sec.LockState | null }) {
  if (!state) return <p className="text-body-sm text-on-surface-variant">Checking the file's protection…</p>;
  const [icon, text, tone] = state.needsPassword
    ? ["lock", "Needs a password to open", "text-error"]
    : state.encrypted
      ? ["lock_open", `Opens without a password, but printing, copying or editing is limited (${state.info?.encryption?.method ?? "encrypted"})`, "text-tertiary"]
      : ["lock_open", "Not protected: anyone can open, print and copy it", "text-on-surface-variant"];
  return (
    <p className={`flex items-start gap-2 text-body-sm ${tone}`}>
      <Icon name={icon} size={18} className="mt-0.5 shrink-0" />
      <span>{text}</span>
    </p>
  );
}

interface ShellProps {
  tool: PdfTool;
  pdf: ReturnType<typeof useOnePdf>;
  subtitle: string;
  state: sec.LockState | null;
  stateErr: string | null;
  children: ReactNode;
  action: string;
  icon: string;
  onRun: () => void;
  disabled: boolean;
  job: ReturnType<typeof usePdfJob>;
  hint?: string;
  output: Uint8Array | null;
  suffix: string;
  resultTitle: string;
  onReset: () => void;
}

function Shell(p: ShellProps) {
  return (
    <PdfWorkspaceGrid
      left={
        <>
          <PdfDropzone
            onFiles={(list) => {
              p.pdf.clearFiles();
              p.pdf.addFiles(list);
            }}
            acceptAttr={p.pdf.acceptAttr}
            meta={p.tool.dropzoneMeta}
            subtitle={p.subtitle}
          />
          {p.pdf.notice && <Notice>{p.pdf.notice}</Notice>}
          {p.pdf.first && (
            <div className={PANEL}>
              <FileInspectorCard file={p.pdf.first} metaLine={p.pdf.first.encrypted ? "Password-protected" : undefined} />
              {p.stateErr ? <Notice>{p.stateErr}</Notice> : <StateBadge state={p.state} />}
              {p.children}
              <RunBar
                actionLabel={p.action}
                actionIcon={p.icon}
                onRun={p.onRun}
                disabled={p.disabled || !p.state}
                running={p.job.running}
                progress={p.job.state.progress}
                message={p.job.state.message}
                error={p.job.state.error}
                onReset={() => {
                  p.pdf.clearFiles();
                  p.onReset();
                  p.job.reset();
                }}
                hint={p.hint}
              />
            </div>
          )}
        </>
      }
      right={<ResultCard title={p.resultTitle} fileName={`${p.pdf.first ? baseNameOf(p.pdf.first.name) : "document"}-${p.suffix}.pdf`} bytes={p.output} downloadLabel="Download PDF" />}
    />
  );
}

/* ---------------------------------- protect ---------------------------------- */

export function ProtectPdf({ tool }: { tool: PdfTool }) {
  const pdf = useOnePdf();
  const job = usePdfJob();
  const { state, err } = useLockState(pdf.bytes);
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [owner, setOwner] = useState("");
  const [bits, setBits] = useState<sec.KeyLength>(256);
  const [perms, setPerms] = useState<sec.PermissionChoice>(sec.ALL_ALLOWED);
  const [output, setOutput] = useState<Uint8Array | null>(null);
  useEffect(() => setOutput(null), [pdf.bytes, pw, again, owner, bits, perms]);
  const restricted = sec.isRestricted(perms);
  const mismatch = !!again && pw !== again;
  const blocker = state?.encrypted ? "This PDF is already protected. Use Change PDF Password, or unlock it first." : !pw ? null : mismatch ? null : restricted && owner === pw ? "Use a different permissions password, or anyone who can open the file can lift the limits." : null;

  return (
    <Shell
      tool={tool}
      pdf={pdf}
      subtitle="Choose a password. Without it, the PDF can't be opened."
      state={state}
      stateErr={err}
      action="Protect PDF"
      icon="lock"
      disabled={!pw || pw !== again || !!blocker}
      onRun={() =>
        job.start(async (report) => {
          if (!pdf.bytes) throw new Error("Add a PDF first");
          report({ phase: "rebuilding", percent: 40, message: "Encrypting…" });
          setOutput(await sec.protectPdf(await getToolkit(), pdf.bytes, { userPassword: pw, ownerPassword: restricted ? owner || undefined : undefined, keyLength: bits, permissions: perms }));
        })
      }
      job={job}
      hint="There is no way to recover a forgotten password, here or anywhere else. Keep it somewhere safe."
      output={output}
      suffix="protected"
      resultTitle="Protected PDF"
      onReset={() => {
        setOutput(null);
        setPw("");
        setAgain("");
      }}
    >
      {blocker && <Notice tone="info">{blocker}</Notice>}
      <div className="grid gap-3 sm:grid-cols-2">
        <PasswordField label="Password" value={pw} onChange={setPw} strength />
        <PasswordField label="Type it again" value={again} onChange={setAgain} hint={mismatch ? "The two passwords are different" : undefined} />
      </div>
      <SegmentedControl<number> label="Encryption" columns={2} value={bits} onChange={(v) => setBits(v as sec.KeyLength)} options={STRENGTH} />
      <Accordion title="Limit printing, copying and editing" icon="block">
        <div className="flex flex-col gap-3">
          <PermissionFields value={perms} onChange={setPerms} />
          {restricted && <PasswordField label="Permissions password" value={owner} onChange={setOwner} hint="Lifts the limits later. Leave empty to use the open password, which lets anyone who opens the file lift them." />}
        </div>
      </Accordion>
    </Shell>
  );
}

/* ---------------------------------- unlock ---------------------------------- */

export function UnlockPdf({ tool }: { tool: PdfTool }) {
  const pdf = useOnePdf();
  const job = usePdfJob();
  const { state, err } = useLockState(pdf.bytes);
  const [pw, setPw] = useState("");
  const [output, setOutput] = useState<Uint8Array | null>(null);
  useEffect(() => setOutput(null), [pdf.bytes, pw]);
  const plain = !!state && !state.encrypted;

  return (
    <Shell
      tool={tool}
      pdf={pdf}
      subtitle="Type the password once and get a copy that opens without it."
      state={state}
      stateErr={err}
      action="Unlock PDF"
      icon="lock_open"
      disabled={plain || (!!state?.needsPassword && !pw)}
      onRun={() =>
        job.start(async (report) => {
          if (!pdf.bytes) throw new Error("Add a PDF first");
          report({ phase: "rebuilding", percent: 40, message: "Checking the password…" });
          setOutput(await sec.unlockPdf(await getToolkit(), pdf.bytes, state?.needsPassword ? pw : ""));
        })
      }
      job={job}
      hint="Only unlock files you own or have permission to change."
      output={output}
      suffix="unlocked"
      resultTitle="Unlocked PDF"
      onReset={() => {
        setOutput(null);
        setPw("");
      }}
    >
      {plain && <Notice tone="info">This PDF has no password or limits, so there is nothing to unlock.</Notice>}
      {state?.needsPassword && <PasswordField label="Password" value={pw} onChange={setPw} autoComplete="current-password" />}
      {state && !state.needsPassword && state.encrypted && <Notice tone="info">This file opens without a password. Unlocking removes its printing, copying and editing limits.</Notice>}
    </Shell>
  );
}

/* ------------------------------- change password ------------------------------- */

export function ChangePassword({ tool }: { tool: PdfTool }) {
  const pdf = useOnePdf();
  const job = usePdfJob();
  const { state, err } = useLockState(pdf.bytes);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [bits, setBits] = useState<sec.KeyLength>(256);
  const [output, setOutput] = useState<Uint8Array | null>(null);
  useEffect(() => setOutput(null), [pdf.bytes, current, next, again, bits]);
  const mismatch = !!again && next !== again;
  const notLocked = !!state && !state.needsPassword;

  return (
    <Shell
      tool={tool}
      pdf={pdf}
      subtitle="Replace a PDF's open password with a new one. Its other settings stay the same."
      state={state}
      stateErr={err}
      action="Change Password"
      icon="key"
      disabled={notLocked || !current || !next || next !== again}
      onRun={() =>
        job.start(async (report) => {
          if (!pdf.bytes) throw new Error("Add a PDF first");
          report({ phase: "rebuilding", percent: 40, message: "Re-encrypting…" });
          setOutput(await sec.changePdfPassword(await getToolkit(), pdf.bytes, current, next, bits));
        })
      }
      job={job}
      hint="The old password stops working on the new copy. Files you already shared keep the old one."
      output={output}
      suffix="new-password"
      resultTitle="PDF With New Password"
      onReset={() => {
        setOutput(null);
        setCurrent("");
        setNext("");
        setAgain("");
      }}
    >
      {notLocked && <Notice tone="info">This PDF opens without a password. To add one, use Protect PDF.</Notice>}
      <PasswordField label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" />
      <div className="grid gap-3 sm:grid-cols-2">
        <PasswordField label="New password" value={next} onChange={setNext} strength />
        <PasswordField label="Type it again" value={again} onChange={setAgain} hint={mismatch ? "The two passwords are different" : undefined} />
      </div>
      <SegmentedControl<number> label="Encryption" columns={2} value={bits} onChange={(v) => setBits(v as sec.KeyLength)} options={STRENGTH} />
    </Shell>
  );
}

/* ---------------------------------- restrict ---------------------------------- */

export function RestrictPdf({ tool }: { tool: PdfTool }) {
  const pdf = useOnePdf();
  const job = usePdfJob();
  const { state, err } = useLockState(pdf.bytes);
  const [owner, setOwner] = useState("");
  const [perms, setPerms] = useState<sec.PermissionChoice>({ print: "full", copy: false, edit: "none" });
  const [output, setOutput] = useState<Uint8Array | null>(null);
  useEffect(() => setOutput(null), [pdf.bytes, owner, perms]);
  const already = !!state?.encrypted;

  return (
    <Shell
      tool={tool}
      pdf={pdf}
      subtitle="Anyone can still open and read the PDF; printing, copying or editing are limited."
      state={state}
      stateErr={err}
      action="Apply Limits"
      icon="block"
      disabled={already || !owner || !sec.isRestricted(perms)}
      onRun={() =>
        job.start(async (report) => {
          if (!pdf.bytes) throw new Error("Add a PDF first");
          report({ phase: "rebuilding", percent: 40, message: "Applying limits…" });
          setOutput(await sec.restrictPdf(await getToolkit(), pdf.bytes, owner, perms));
        })
      }
      job={job}
      hint="Adobe Reader, Chrome, Edge and macOS Preview respect these limits, but some apps ignore them. For real secrecy, use Protect PDF."
      output={output}
      suffix="restricted"
      resultTitle="Restricted PDF"
      onReset={() => {
        setOutput(null);
        setOwner("");
      }}
    >
      {already && <Notice tone="info">This PDF is already protected. Unlock it first, then set new limits.</Notice>}
      <PermissionFields value={perms} onChange={setPerms} />
      {!sec.isRestricted(perms) && <Notice tone="info">Everything is allowed. Limit at least one thing.</Notice>}
      <PasswordField label="Permissions password" value={owner} onChange={setOwner} strength hint="Needed to lift the limits later. It is not asked for when opening the file." />
    </Shell>
  );
}
