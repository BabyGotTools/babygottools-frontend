"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import { parseQrContent, type QrContent } from "../engines";
import { BTN, BTN_MAIN, CARD } from "./alarm";

type Decoder = (data: Uint8ClampedArray, w: number, h: number) => { data: string } | null;

/** Read QR codes from an image file, a pasted screenshot or the camera, entirely in the browser. */
export default function QrScanner() {
  const [decoder, setDecoder] = useState<Decoder | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("Choose an image, paste a screenshot or start the camera.");
  const [camOn, setCamOn] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    import("jsqr").then((m) => setDecoder(() => m.default as unknown as Decoder));
  }, []);

  const decodeCanvas = useCallback(
    (source: CanvasImageSource, w: number, h: number): string | null => {
      if (!decoder) return null;
      const canvas = canvasRef.current ?? (canvasRef.current = document.createElement("canvas"));
      // Large photos are scaled down: faster, and jsQR copes better.
      const scale = Math.min(1, 1600 / Math.max(w, h));
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      return decoder(img.data, img.width, img.height)?.data ?? null;
    },
    [decoder]
  );

  const readFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        setStatus("That file isn't an image. Use a PNG, JPG, WebP or screenshot.");
        return;
      }
      try {
        const bmp = await createImageBitmap(file);
        const found = decodeCanvas(bmp, bmp.width, bmp.height);
        if (found !== null) {
          setText(found);
          setStatus("QR code found.");
        } else {
          setText(null);
          setStatus("No QR code found. Try a sharper, closer image with the whole code visible.");
        }
      } catch {
        setStatus("That image couldn't be read.");
      }
    },
    [decodeCanvas]
  );

  /* Paste a screenshot anywhere on the page. */
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const f = Array.from(e.clipboardData?.files ?? []).find((x) => x.type.startsWith("image/"));
      if (f) void readFile(f);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [readFile]);

  const stopCam = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamOn(false);
  }, []);

  useEffect(() => stopCam, [stopCam]);

  const startCam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      setCamOn(true);
      setStatus("Point the camera at a QR code.");
      const v = videoRef.current!;
      v.srcObject = stream;
      await v.play();
      const loop = () => {
        if (!streamRef.current) return;
        if (v.videoWidth) {
          const found = decodeCanvas(v, v.videoWidth, v.videoHeight);
          if (found !== null) {
            setText(found);
            setStatus("QR code found.");
            stopCam();
            return;
          }
        }
        setTimeout(() => requestAnimationFrame(loop), 150);
      };
      loop();
    } catch {
      setStatus("The camera couldn't start. Allow camera access in your browser, or upload an image instead.");
      stopCam();
    }
  };

  const content: QrContent | null = text === null ? null : parseQrContent(text);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      <section className={`${CARD} p-5 flex flex-col gap-4`} aria-label="Scan">
        <label
          className="flex flex-col items-center justify-center gap-2 min-h-[180px] rounded-[14px] border-2 border-dashed border-line-strong hover:bg-surface-container-low cursor-pointer text-center px-4"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files[0];
            if (f) void readFile(f);
          }}
        >
          <Icon name="qr_code_scanner" size={32} className="text-on-surface-variant" />
          <span className="font-medium">Drop an image here or click to choose</span>
          <span className="text-body-sm text-on-surface-variant">You can also paste a screenshot (Ctrl/⌘ + V)</span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void readFile(f);
              e.target.value = "";
            }}
          />
        </label>
        <video ref={videoRef} className={`w-full rounded-[14px] bg-black ${camOn ? "" : "hidden"}`} muted playsInline aria-label="Camera preview" />
        <div className="flex flex-wrap gap-2">
          {camOn ? (
            <button type="button" className={BTN} onClick={stopCam}>
              <Icon name="videocam_off" size={18} /> Stop camera
            </button>
          ) : (
            <button type="button" className={BTN_MAIN} onClick={startCam} disabled={!decoder}>
              <Icon name="photo_camera" size={18} /> Use camera
            </button>
          )}
        </div>
        <p role="status" className="text-body-sm text-on-surface-variant">
          {decoder ? status : "Loading the reader…"}
        </p>
      </section>

      <section className={`${CARD} p-5 flex flex-col gap-3 min-w-0`} aria-label="Result">
        <span className="font-medium">Result</span>
        {content === null ? (
          <p className="py-6 text-body-md text-tx-faint">The decoded content appears here.</p>
        ) : (
          <>
            <p className="text-label-sm text-on-surface-variant">
              {{ url: "Link", wifi: "Wi-Fi network", email: "Email address", phone: "Phone number", contact: "Contact card", text: "Text" }[content.kind]}
            </p>
            {content.kind === "wifi" ? (
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body-md">
                <dt className="text-on-surface-variant">Network</dt>
                <dd className="font-mono break-all">{content.ssid}</dd>
                <dt className="text-on-surface-variant">Password</dt>
                <dd className="font-mono break-all">{content.password || "(none)"}</dd>
                <dt className="text-on-surface-variant">Security</dt>
                <dd>{content.security}</dd>
              </dl>
            ) : content.kind === "url" ? (
              <p className="font-mono break-all text-body-md">
                {content.url}
                <span className="block mt-2 text-body-sm text-on-surface-variant font-sans">
                  Check the address before opening it. QR codes can point anywhere.
                </span>
              </p>
            ) : (
              <p className="font-mono whitespace-pre-wrap break-all text-body-md">{text}</p>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              <CopyButton value={text ?? ""} className={BTN} iconSize={16} label="Copy text" />
              {content.kind === "url" && (
                <a className={BTN} href={content.url} target="_blank" rel="noopener noreferrer nofollow">
                  <Icon name="open_in_new" size={16} /> Open link
                </a>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
