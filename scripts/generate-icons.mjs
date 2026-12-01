// QuizMe PWA icon generator - rasterizes public/icon.svg and
// public/icon-maskable.svg to PNG. Runs in CI (GitHub Actions),
// where @resvg/resvg-js is installed (npm install --no-save).
import { Resvg } from "@resvg/resvg-js";
import { readFileSync, writeFileSync } from "node:fs";

function render(svgPath, size, out) {
  const svg = readFileSync(svgPath, "utf8");
  const png = new Resvg(svg, {
    fitTo: { mode: "width", value: size },
    background: "rgba(0,0,0,0)",
  }).render().asPng();
  writeFileSync(out, png);
  console.log(out + ": " + size + "x" + size + " (" + png.length + " bytes)");
}

render("public/icon.svg", 512, "public/icon-512.png");
render("public/icon.svg", 192, "public/icon-192.png");
render("public/icon-maskable.svg", 512, "public/icon-maskable-512.png");
render("public/icon-maskable.svg", 180, "public/apple-touch-icon.png");
