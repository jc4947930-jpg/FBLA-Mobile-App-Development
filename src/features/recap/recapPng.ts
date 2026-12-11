import { err, ok, type Result } from "../../lib/result";

export const RECAP_WIDTH = 1080;
export const RECAP_HEIGHT = 1350;

/**
 * The card is HTML. A foreignObject is how that HTML becomes a PNG without
 * another library. Some phone webviews paint that SVG blank, so a blank result
 * is drawn again from the same words.
 */
export function recapSvg(node: HTMLElement): string {
  const clone = node.cloneNode(true) as HTMLElement;
  clone.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
  const body = new XMLSerializer().serializeToString(clone);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${RECAP_WIDTH}" height="${RECAP_HEIGHT}"><foreignObject width="${RECAP_WIDTH}" height="${RECAP_HEIGHT}">${body}</foreignObject></svg>`;
}

export async function elementToPng(node: HTMLElement): Promise<Result<Blob, string>> {
  const fromHtml = document.createElement("canvas");
  fromHtml.width = RECAP_WIDTH;
  fromHtml.height = RECAP_HEIGHT;
  const painted = await paintSvg(fromHtml, recapSvg(node));
  const canvas = painted ? fromHtml : fallbackCanvas(node);
  const blob = await canvasBlob(canvas);
  if (!blob) return err("Could not save the recap card.");
  return ok(blob);
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

async function paintSvg(canvas: HTMLCanvasElement, svg: string): Promise<boolean> {
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  const image = new Image();
  const loaded = await new Promise<boolean>((resolve) => {
    image.onload = () => resolve(true);
    image.onerror = () => resolve(false);
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  if (!loaded) return false;
  ctx.drawImage(image, 0, 0, RECAP_WIDTH, RECAP_HEIGHT);
  try {
    return ctx.getImageData(8, 8, 1, 1).data[3] !== 0;
  } catch {
    return false;
  }
}

function fallbackCanvas(node: HTMLElement): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = RECAP_WIDTH;
  canvas.height = RECAP_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, RECAP_WIDTH, RECAP_HEIGHT);
  drawMotif(ctx);
  ctx.fillStyle = "#0f172a";
  ctx.font = "48px sans-serif";
  let y = 280;
  for (const line of textLines(node)) {
    if (y > RECAP_HEIGHT - 72) break;
    ctx.fillText(line, 72, y, RECAP_WIDTH - 144);
    y += 64;
  }
  return canvas;
}

function textLines(node: HTMLElement): string[] {
  const lines: string[] = [];
  node.querySelectorAll("h1, h2, p").forEach((el) => {
    const text = el.textContent?.trim();
    if (text) lines.push(text);
  });
  return lines;
}

function drawMotif(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.translate(72, 48);
  ctx.strokeStyle = "#0f172a";
  ctx.fillStyle = "#0f172a";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(16, 80);
  ctx.lineTo(64, 24);
  ctx.lineTo(112, 80);
  ctx.stroke();
  for (const [x, y] of [
    [16, 80],
    [64, 24],
    [112, 80],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(64, 72, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}
