import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { createPdfToolkit } from "pdfstudio";
import * as sec from "@/features/pdf-tools/engines/security";

const blank = async () => {
  const d = await PDFDocument.create();
  d.addPage([200, 200]);
  return d.save();
};

describe("PDF passwords", () => {
  it("protects, reads state, rejects a wrong password and unlocks", async () => {
    const tk = await createPdfToolkit();
    const src = await blank();
    expect(await sec.lockState(tk, src)).toMatchObject({ needsPassword: false, encrypted: false });
    const locked = await sec.protectPdf(tk, src, { userPassword: "open-me", keyLength: 256, permissions: sec.ALL_ALLOWED });
    expect(await sec.lockState(tk, locked)).toMatchObject({ needsPassword: true, encrypted: true });
    expect(await sec.tryPassword(tk, locked, "nope")).toBeNull();
    expect((await sec.tryPassword(tk, locked, "open-me"))?.encryption?.method).toBe("AESv3");
    await expect(sec.unlockPdf(tk, locked, "nope")).rejects.toThrow(/not right/);
    const open = await sec.unlockPdf(tk, locked, "open-me");
    expect((await sec.lockState(tk, open)).encrypted).toBe(false);
  });

  it("restricts without an open password and keeps limits when the password changes", async () => {
    const tk = await createPdfToolkit();
    const src = await blank();
    await expect(sec.restrictPdf(tk, src, "owner", sec.ALL_ALLOWED)).rejects.toThrow(/at least one/);
    const r = await sec.restrictPdf(tk, src, "owner", { print: "none", copy: false, edit: "none" });
    const st = await sec.lockState(tk, r);
    expect(st).toMatchObject({ needsPassword: false, encrypted: true });
    expect(sec.choiceFromInfo(st.info)).toEqual({ print: "none", copy: false, edit: "none" });

    const both = await sec.protectPdf(tk, src, { userPassword: "u", ownerPassword: "o", keyLength: 128, permissions: { print: "full", copy: false, edit: "all" } });
    const changed = await sec.changePdfPassword(tk, both, "o", "u2", 256);
    expect(await sec.tryPassword(tk, changed, "u")).toBeNull();
    const info = await sec.tryPassword(tk, changed, "u2");
    expect(info?.encryption?.permissions.extract).toBe(false);
    await expect(sec.changePdfPassword(tk, both, "bad", "x", 256)).rejects.toThrow(/current password/);
  });

  it("rates passwords", () => {
    expect(sec.passwordStrength("").score).toBe(0);
    expect(sec.passwordStrength("password123").label).toMatch(/common/);
    expect(sec.passwordStrength("abcdefgh").score).toBe(1);
    expect(sec.passwordStrength("Tr0ub4dor&3xyz").score).toBe(3);
    expect(sec.passwordStrength("correct horse battery staple").score).toBe(4);
  });
});
