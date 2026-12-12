/**
 * Screenshot frames: macOS and Windows windows, a browser, a phone and a laptop, on a background with a
 * shadow, plus box and arrow annotations. Everything is drawn on a canvas (browser only); sizes scale with
 * the screenshot so the frame looks the same on any resolution.
 */

export type FrameId = "none" | "macos" | "windows" | "browser" | "phone" | "laptop";

export interface Annotation {
  kind: "box" | "arrow";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  /** Line width as % of the screenshot width. */
  width: number;
}

export interface ShotOptions {
  frame: FrameId;
  dark: boolean;
  title: string;
  url: string;
  background: "none" | "solid" | "gradient";
  color1: string;
  color2: string;
  angle: number;
  /** Space around the frame, as % of the screenshot width. */
  padding: number;
  /** 0–100. */
  shadow: number;
  /** Window corner radius as % of the screenshot width. */
  radius: number;
  annotations: Annotation[];
}

export const SHOT_DEFAULTS: ShotOptions = {
  frame: "macos",
  dark: false,
  title: "",
  url: "example.com",
  background: "gradient",
  color1: "#6366f1",
  color2: "#ec4899",
  angle: 135,
  padding: 8,
  shadow: 45,
  radius: 1.2,
  annotations: [],
};

/** Draw arrows and boxes onto the screenshot itself. */
export function drawAnnotations(g: CanvasRenderingContext2D, list: Annotation[], w: number) {
  for (const a of list) {
    const lw = Math.max(1, (a.width / 100) * w);
    g.save();
    g.strokeStyle = a.color;
    g.fillStyle = a.color;
    g.lineWidth = lw;
    g.lineCap = "round";
    g.lineJoin = "round";
    if (a.kind === "box") {
      const x = Math.min(a.x1, a.x2), y = Math.min(a.y1, a.y2);
      g.beginPath();
      g.roundRect(x, y, Math.abs(a.x2 - a.x1), Math.abs(a.y2 - a.y1), lw * 1.5);
      g.stroke();
    } else {
      const ang = Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
      const head = lw * 4.5;
      g.beginPath();
      g.moveTo(a.x1, a.y1);
      g.lineTo(a.x2 - Math.cos(ang) * head * 0.8, a.y2 - Math.sin(ang) * head * 0.8);
      g.stroke();
      g.beginPath();
      g.moveTo(a.x2, a.y2);
      g.lineTo(a.x2 - head * Math.cos(ang - 0.45), a.y2 - head * Math.sin(ang - 0.45));
      g.lineTo(a.x2 - head * Math.cos(ang + 0.45), a.y2 - head * Math.sin(ang + 0.45));
      g.closePath();
      g.fill();
    }
    g.restore();
  }
}

interface Chrome {
  /** Extra space around the screenshot: [top, right, bottom, left]. */
  inset: [number, number, number, number];
  /** Space under the frame for a laptop base. */
  below: number;
  /** Extra width on each side for a laptop base wider than the screen. */
  side: number;
  draw: (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void;
  /** Clip for the screenshot (rounded corners), or null. */
  clip: (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void;
}

function chrome(o: ShotOptions, w: number): Chrome {
  const u = w / 100; // 1% of the screenshot width
  const r = Math.max(0, o.radius * u);
  const bar = Math.max(22, 3.4 * u);
  const dark = o.dark;
  const font = (px: number, weight = 500) => `${weight} ${px}px -apple-system, "Segoe UI", Arial, sans-serif`;
  const rectClip = (g: CanvasRenderingContext2D, x: number, y: number, ww: number, hh: number, rr: number[]) => {
    g.beginPath();
    g.roundRect(x, y, ww, hh, rr);
    g.clip();
  };
  const lights = (g: CanvasRenderingContext2D, x: number, cy: number) => {
    const d = bar * 0.36, gap = bar * 0.56;
    ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(x + d / 2 + i * gap, cy, d / 2, 0, Math.PI * 2);
      g.fill();
    });
  };

  if (o.frame === "macos" || o.frame === "browser") {
    const top = o.frame === "browser" ? bar * 1.9 : bar;
    return {
      inset: [top, 0, 0, 0],
      below: 0,
      side: 0,
      clip: (g, x, y, ww, hh) => rectClip(g, x, y, ww, hh, [0, 0, r, r]),
      draw: (g, x, y, ww) => {
        g.fillStyle = dark ? "#2b2b2f" : "#ececee";
        g.beginPath();
        g.roundRect(x, y - top, ww, top, [r, r, 0, 0]);
        g.fill();
        g.fillStyle = dark ? "#1f1f22" : "#d6d6da";
        g.fillRect(x, y - 1, ww, 1);
        lights(g, x + bar * 0.55, y - top + bar / 2);
        if (o.frame === "macos") {
          if (o.title) {
            g.fillStyle = dark ? "#d4d4d8" : "#3f3f46";
            g.font = font(bar * 0.42, 600);
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillText(o.title, x + ww / 2, y - top + bar / 2, ww * 0.6);
          }
          return;
        }
        // Address bar.
        const ah = bar * 0.72, ax = x + ww * 0.12, aw = ww * 0.76, ay = y - top + bar + (top - bar - ah) / 2 - bar * 0.05;
        g.fillStyle = dark ? "#3a3a3f" : "#ffffff";
        g.beginPath();
        g.roundRect(ax, ay, aw, ah, ah / 2);
        g.fill();
        g.fillStyle = dark ? "#a1a1aa" : "#71717a";
        g.font = font(ah * 0.5);
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(o.url || "", ax + aw / 2, ay + ah / 2, aw * 0.9);
        // Tab.
        if (o.title) {
          g.font = font(bar * 0.38);
          g.textAlign = "left";
          g.fillStyle = dark ? "#e4e4e7" : "#27272a";
          g.fillText(o.title, x + bar * 2.6, y - top + bar / 2, ww * 0.5);
        }
      },
    };
  }
  if (o.frame === "windows") {
    return {
      inset: [bar, 0, 0, 0],
      below: 0,
      side: 0,
      clip: (g, x, y, ww, hh) => rectClip(g, x, y, ww, hh, [0, 0, Math.min(r, 0.8 * u), Math.min(r, 0.8 * u)]),
      draw: (g, x, y, ww) => {
        const rr = Math.min(r, 0.8 * u);
        g.fillStyle = dark ? "#202020" : "#f3f3f3";
        g.beginPath();
        g.roundRect(x, y - bar, ww, bar, [rr, rr, 0, 0]);
        g.fill();
        g.strokeStyle = dark ? "#e5e5e5" : "#1f1f1f";
        g.lineWidth = Math.max(1, bar * 0.04);
        const bw = bar * 1.6, cy = y - bar / 2, s = bar * 0.17;
        const cx = (i: number) => x + ww - bw * (i + 0.5);
        g.beginPath(); // close ×
        g.moveTo(cx(0) - s, cy - s); g.lineTo(cx(0) + s, cy + s);
        g.moveTo(cx(0) + s, cy - s); g.lineTo(cx(0) - s, cy + s);
        g.stroke();
        g.strokeRect(cx(1) - s, cy - s, s * 2, s * 2); // maximise □
        g.beginPath(); // minimise –
        g.moveTo(cx(2) - s, cy); g.lineTo(cx(2) + s, cy);
        g.stroke();
        if (o.title) {
          g.fillStyle = dark ? "#e5e5e5" : "#1f1f1f";
          g.font = font(bar * 0.4, 400);
          g.textAlign = "left";
          g.textBaseline = "middle";
          g.fillText(o.title, x + bar * 0.5, cy, ww - bw * 3.5);
        }
      },
    };
  }
  if (o.frame === "phone") {
    const bez = 4.5 * u, pr = 14 * u;
    return {
      inset: [bez, bez, bez, bez],
      below: 0,
      side: 0,
      clip: (g, x, y, ww, hh) => rectClip(g, x, y, ww, hh, [pr - bez, pr - bez, pr - bez, pr - bez]),
      draw: (g, x, y, ww, hh) => {
        g.fillStyle = dark ? "#0b0b0c" : "#1c1c1e";
        g.beginPath();
        g.roundRect(x - bez, y - bez, ww + bez * 2, hh + bez * 2, pr);
        g.fill();
        g.strokeStyle = dark ? "#3f3f46" : "#52525b";
        g.lineWidth = Math.max(1, u * 0.6);
        g.stroke();
      },
    };
  }
  if (o.frame === "laptop") {
    const bez = 2.6 * u, topBez = 3.6 * u, base = 3.2 * u, side = 7 * u;
    return {
      inset: [topBez, bez, bez, bez],
      below: base,
      side,
      clip: () => undefined,
      draw: (g, x, y, ww, hh) => {
        g.fillStyle = "#18181b";
        g.beginPath();
        g.roundRect(x - bez, y - topBez, ww + bez * 2, hh + topBez + bez, [2 * u, 2 * u, 0, 0]);
        g.fill();
        g.fillStyle = "#3f3f46";
        g.beginPath();
        g.arc(x + ww / 2, y - topBez / 2, u * 0.45, 0, Math.PI * 2);
        g.fill();
        // Base.
        const by = y + hh + bez;
        const grad = g.createLinearGradient(0, by, 0, by + base);
        grad.addColorStop(0, dark ? "#71717a" : "#d4d4d8");
        grad.addColorStop(1, dark ? "#3f3f46" : "#a1a1aa");
        g.fillStyle = grad;
        g.beginPath();
        g.roundRect(x - bez - side, by, ww + (bez + side) * 2, base, [0, 0, base * 0.9, base * 0.9]);
        g.fill();
        g.fillStyle = dark ? "#52525b" : "#bdbdc4";
        g.beginPath();
        g.roundRect(x + ww / 2 - 8 * u, by, 16 * u, base * 0.32, [0, 0, u, u]);
        g.fill();
      },
    };
  }
  return { inset: [0, 0, 0, 0], below: 0, side: 0, clip: (g, x, y, ww, hh) => (r > 0 ? rectClip(g, x, y, ww, hh, [r, r, r, r]) : undefined), draw: () => undefined };
}

/** Frame a screenshot. `src` is the screenshot (any size). */
export function renderShot(src: CanvasImageSource & { width: number; height: number }, o: ShotOptions): HTMLCanvasElement {
  const w = src.width, h = src.height;
  const ch = chrome(o, w);
  const [t, rt, b, l] = ch.inset;
  const pad = o.background === "none" && o.shadow === 0 ? 0 : (o.padding / 100) * w;
  const frameW = w + l + rt + ch.side * 2, frameH = h + t + b + ch.below;
  const c = document.createElement("canvas");
  c.width = Math.round(frameW + pad * 2);
  c.height = Math.round(frameH + pad * 2);
  const g = c.getContext("2d")!;
  if (o.background === "solid") {
    g.fillStyle = o.color1;
    g.fillRect(0, 0, c.width, c.height);
  } else if (o.background === "gradient") {
    const a = ((o.angle - 90) * Math.PI) / 180;
    const len = Math.abs(c.width * Math.cos(a)) + Math.abs(c.height * Math.sin(a));
    const cx = c.width / 2, cy = c.height / 2;
    const grad = g.createLinearGradient(cx - (Math.cos(a) * len) / 2, cy - (Math.sin(a) * len) / 2, cx + (Math.cos(a) * len) / 2, cy + (Math.sin(a) * len) / 2);
    grad.addColorStop(0, o.color1);
    grad.addColorStop(1, o.color2);
    g.fillStyle = grad;
    g.fillRect(0, 0, c.width, c.height);
  }
  // Draw the framed screenshot on its own canvas, then paint it once with a shadow that follows its outline.
  const f = document.createElement("canvas");
  f.width = Math.max(1, Math.round(frameW));
  f.height = Math.max(1, Math.round(frameH));
  const fg = f.getContext("2d")!;
  const x = l + ch.side, y = t;
  ch.draw(fg, x, y, w, h);
  const shot = document.createElement("canvas");
  shot.width = w;
  shot.height = h;
  const sg = shot.getContext("2d")!;
  sg.drawImage(src, 0, 0);
  drawAnnotations(sg, o.annotations, w);
  fg.save();
  ch.clip(fg, x, y, w, h);
  if (o.frame !== "none") {
    fg.fillStyle = o.dark ? "#18181b" : "#ffffff";
    fg.fillRect(x, y, w, h);
  }
  fg.drawImage(shot, x, y);
  fg.restore();
  if (o.shadow > 0) {
    g.shadowColor = `rgba(0,0,0,${0.15 + (o.shadow / 100) * 0.45})`;
    g.shadowBlur = (o.shadow / 100) * w * 0.06;
    g.shadowOffsetY = (o.shadow / 100) * w * 0.02;
  }
  g.drawImage(f, Math.round(pad), Math.round(pad));
  return c;
}

/** Where the screenshot's top-left corner lands in the rendered image (for mapping clicks to it). */
export function shotOffset(o: ShotOptions, w: number): [number, number] {
  const ch = chrome(o, w);
  const pad = o.background === "none" && o.shadow === 0 ? 0 : (o.padding / 100) * w;
  return [Math.round(pad) + ch.inset[3] + ch.side, Math.round(pad) + ch.inset[0]];
}

/** A made-up app screen, so the frames can be tried without a screenshot. Phone-shaped for the phone frame. */
export function sampleScreenshot(phone: boolean): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = phone ? 780 : 1600;
  c.height = phone ? 1688 : 1000;
  const g = c.getContext("2d")!;
  const W = c.width, H = c.height;
  g.fillStyle = "#f8fafc";
  g.fillRect(0, 0, W, H);
  const u = W / 100;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, W, phone ? 14 * u : 6 * u);
  g.fillStyle = "#4f46e5";
  g.beginPath();
  g.roundRect(4 * u, phone ? 6 * u : 1.6 * u, phone ? 8 * u : 2.8 * u, phone ? 8 * u : 2.8 * u, u);
  g.fill();
  g.fillStyle = "#0f172a";
  g.font = `700 ${phone ? 5 * u : 1.6 * u}px Arial, sans-serif`;
  g.textBaseline = "middle";
  g.fillText("Dashboard", phone ? 15 * u : 8 * u, phone ? 10 * u : 3 * u);
  const top = phone ? 18 * u : 9 * u;
  const left = phone ? 4 * u : 20 * u;
  if (!phone) {
    g.fillStyle = "#eef2ff";
    g.fillRect(0, 6 * u, 17 * u, H);
    ["Overview", "Projects", "Reports", "Team", "Settings"].forEach((t, i) => {
      g.fillStyle = i === 0 ? "#4f46e5" : "#475569";
      g.font = `${i === 0 ? 700 : 400} ${1.3 * u}px Arial, sans-serif`;
      g.fillText(t, 3 * u, 10 * u + i * 4 * u);
    });
  }
  const cols = phone ? 1 : 3;
  const cw = (W - left - 4 * u - (cols - 1) * 2 * u) / cols;
  const colors = ["#4f46e5", "#db2777", "#059669"];
  for (let i = 0; i < (phone ? 3 : 3); i++) {
    const x = left + (i % cols) * (cw + 2 * u), y = top + Math.floor(i / cols) * (phone ? 28 * u : 0);
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.roundRect(x, y, cw, phone ? 24 * u : 12 * u, u);
    g.fill();
    g.fillStyle = "#64748b";
    g.font = `${phone ? 3.6 * u : 1.2 * u}px Arial, sans-serif`;
    g.fillText(["Revenue", "New users", "Uptime"][i], x + 2 * u, y + (phone ? 6 * u : 3 * u));
    g.fillStyle = colors[i];
    g.font = `700 ${phone ? 8 * u : 2.6 * u}px Arial, sans-serif`;
    g.fillText(["$48,120", "1,284", "99.98%"][i], x + 2 * u, y + (phone ? 15 * u : 7.5 * u));
  }
  const chartY = phone ? top + 86 * u : top + 15 * u;
  const chartH = phone ? 50 * u : H - chartY - 4 * u;
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.roundRect(left, chartY, W - left - 4 * u, chartH, u);
  g.fill();
  g.strokeStyle = "#4f46e5";
  g.lineWidth = phone ? u : 0.35 * u;
  g.beginPath();
  for (let i = 0; i <= 20; i++) {
    const x = left + 3 * u + (i / 20) * (W - left - 10 * u);
    const y = chartY + chartH * (0.75 - 0.45 * (i / 20) - 0.12 * Math.sin(i * 0.9));
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.stroke();
  return c;
}
