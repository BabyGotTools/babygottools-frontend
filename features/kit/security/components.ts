/** Custom-interface Security tools, each loaded as its own chunk. */
import type { ComponentType } from "react";

export const COMPONENTS: Record<string, () => Promise<{ default: ComponentType }>> = {
  TotpGenerator: () => import("./components/TotpGenerator"),
  EncryptFile: () => import("./components/FileCrypt").then((m) => ({ default: m.EncryptFile })),
  DecryptFile: () => import("./components/FileCrypt").then((m) => ({ default: m.DecryptFile })),
  KeyPairGenerator: () => import("./components/KeyGenerators").then((m) => ({ default: m.KeyPairGenerator })),
  RsaKeyGenerator: () => import("./components/KeyGenerators").then((m) => ({ default: m.RsaKeyGenerator })),
  SshKeyGenerator: () => import("./components/KeyGenerators").then((m) => ({ default: m.SshKeyGenerator })),
  ExifViewer: () => import("./components/ExifViewer"),
};
