/** A 1080×1350 image of a text's progress, for the share sheet. Browser only. */
export async function shareProgressImage({
  title,
  mastery,
  daysLeft,
  labels,
}: {
  title: string
  mastery: number
  daysLeft: number | null
  labels: { shareCardSub: string; daysLeft: string; dayJ: string }
}): Promise<File> {
  const W = 1080
  const H = 1350
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("no canvas")

  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, "#4f46e5")
  bg.addColorStop(1, "#7c3aed")
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  const font = (weight: number, size: number) => `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`
  ctx.fillStyle = "rgba(255,255,255,0.85)"
  ctx.font = font(700, 44)
  ctx.fillText("Keepla", 96, 140)

  // Title, wrapped on at most 3 lines.
  ctx.fillStyle = "#ffffff"
  ctx.font = font(800, 76)
  const lines = wrap(ctx, title, W - 192).slice(0, 3)
  lines.forEach((l, i) => ctx.fillText(l, 96, 360 + i * 92))

  ctx.font = font(900, 260)
  ctx.fillText(`${mastery} %`, 88, 900)
  ctx.fillStyle = "rgba(255,255,255,0.85)"
  ctx.font = font(500, 44)
  ctx.fillText(labels.shareCardSub, 96, 980)

  // Mastery bar
  ctx.fillStyle = "rgba(255,255,255,0.2)"
  roundRect(ctx, 96, 1040, W - 192, 28, 14)
  ctx.fillStyle = "#ffffff"
  roundRect(ctx, 96, 1040, Math.max(28, ((W - 192) * mastery) / 100), 28, 14)

  if (daysLeft !== null && daysLeft >= 0) {
    ctx.font = font(700, 52)
    ctx.fillText(daysLeft === 0 ? labels.dayJ : labels.daysLeft.replace("{n}", String(daysLeft)), 96, 1200)
  }

  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"))
  if (!blob) throw new Error("no image")
  return new File([blob], "keepla.png", { type: "image/png" })
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = []
  let line = ""
  for (const word of text.split(/\s+/)) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > max && line) {
      out.push(line)
      line = word
    } else line = test
  }
  if (line) out.push(line)
  return out
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}
