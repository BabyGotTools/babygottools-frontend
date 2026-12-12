/**
 * Password tools (protect, unlock, change password, restrict) over qpdf. The toolkit is passed in so the same
 * code runs in the browser (vendored WASM) and in tests (the npm package).
 */
import type { PdfInfo, PdfToolkit, Permissions } from "pdfstudio";

type Toolkit = Pick<PdfToolkit, "lock" | "unlock" | "changePassword" | "getInfo" | "requiresPassword">;

export type KeyLength = 128 | 256;

export interface PermissionChoice {
  print: "full" | "low" | "none";
  copy: boolean;
  edit: "all" | "annotate" | "form" | "assembly" | "none";
}

export const ALL_ALLOWED: PermissionChoice = { print: "full", copy: true, edit: "all" };

/** Screen readers keep access whatever is chosen: blocking them hurts people, not copying. */
export const toPermissions = (c: PermissionChoice): Permissions => ({ print: c.print, modify: c.edit, extract: c.copy, accessibility: true });

export const isRestricted = (c: PermissionChoice) => c.print !== "full" || !c.copy || c.edit !== "all";

export interface ProtectOptions {
  userPassword: string;
  /** Needed to change the permissions later; defaults to the open password. */
  ownerPassword?: string;
  keyLength: KeyLength;
  permissions: PermissionChoice;
}

/** Add an open password, with optional restrictions. */
export async function protectPdf(tk: Toolkit, bytes: Uint8Array, o: ProtectOptions): Promise<Uint8Array> {
  if (!o.userPassword) throw new Error("Type a password to open the PDF with");
  return tk.lock(bytes, { userPassword: o.userPassword, ownerPassword: o.ownerPassword || undefined, keyLength: o.keyLength, permissions: toPermissions(o.permissions) });
}

/** No open password, but printing, copying or editing limited until the owner password is given. */
export async function restrictPdf(tk: Toolkit, bytes: Uint8Array, ownerPassword: string, permissions: PermissionChoice, keyLength: KeyLength = 256): Promise<Uint8Array> {
  if (!ownerPassword) throw new Error("Type a permissions password, so the limits can be lifted later");
  if (!isRestricted(permissions)) throw new Error("Choose at least one thing to limit");
  return tk.lock(bytes, { userPassword: "", ownerPassword, keyLength, permissions: toPermissions(permissions) });
}

export interface LockState {
  /** A password is needed just to open it. */
  needsPassword: boolean;
  encrypted: boolean;
  info: PdfInfo | null;
}

/** What protection a file has, without a password. */
export async function lockState(tk: Toolkit, bytes: Uint8Array): Promise<LockState> {
  const needsPassword = await tk.requiresPassword(bytes);
  if (needsPassword) return { needsPassword, encrypted: true, info: null };
  const info = await tk.getInfo(bytes);
  return { needsPassword, encrypted: info.encrypted, info };
}

const wrongPassword = (e: unknown) => e instanceof Error && /password/i.test(e.message);

/** Check a password; returns the file's info when it opens, or null when the password is wrong. */
export async function tryPassword(tk: Toolkit, bytes: Uint8Array, password: string): Promise<PdfInfo | null> {
  try {
    return await tk.getInfo(bytes, { password });
  } catch (e) {
    if (wrongPassword(e)) return null;
    throw e;
  }
}

/** Remove the password and every restriction. Throws "wrong password" in plain words. */
export async function unlockPdf(tk: Toolkit, bytes: Uint8Array, password: string): Promise<Uint8Array> {
  try {
    return await tk.unlock(bytes, { password });
  } catch (e) {
    if (wrongPassword(e)) throw new Error("That password is not right for this PDF. Check capital letters and try again.");
    throw e;
  }
}

/** Permissions the file grants now, in the shape the protect form uses. */
export function choiceFromInfo(info: PdfInfo | null): PermissionChoice {
  const p = info?.encryption?.permissions;
  if (!p) return ALL_ALLOWED;
  return {
    print: p.print ? "full" : "none",
    copy: p.extract,
    edit: p.modify ? "all" : p.annotate ? "annotate" : p.fillForms ? "form" : p.assemble ? "assembly" : "none",
  };
}

/** Replace the open password, keeping the same restrictions. */
export async function changePdfPassword(tk: Toolkit, bytes: Uint8Array, current: string, next: string, keyLength: KeyLength): Promise<Uint8Array> {
  if (!next) throw new Error("Type the new password");
  const info = await tryPassword(tk, bytes, current);
  if (!info) throw new Error("The current password is not right for this PDF.");
  const kept = choiceFromInfo(info.encryption?.ownerPasswordMatched ? info : null);
  return tk.changePassword(bytes, { currentPassword: current, newPassword: next, keyLength, permissions: isRestricted(kept) ? toPermissions(kept) : undefined });
}

/** Rough strength of a password: 0 (weak) to 4 (strong), with a short reason. */
export function passwordStrength(pw: string): { score: 0 | 1 | 2 | 3 | 4; label: string } {
  if (!pw) return { score: 0, label: "No password" };
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  const common = /^(password|123456|qwerty|letmein|admin|welcome)/i.test(pw);
  let score = pw.length >= 16 ? 4 : pw.length >= 12 ? 3 : pw.length >= 8 ? 2 : 1;
  if (classes <= 1 && score > 1) score -= 1;
  if (common) score = 0;
  const s = Math.max(0, Math.min(4, score)) as 0 | 1 | 2 | 3 | 4;
  return { score: s, label: common ? "Very common, easy to guess" : ["Too short", "Weak", "Fair", "Good", "Strong"][s] };
}
