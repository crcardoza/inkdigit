const patterns = [
  "M120 28 C10 28 20 230 125 230 C230 230 220 28 120 28",
  "M87 72 L130 30 L130 224",
  "M50 84 Q54 20 130 30 Q245 52 120 144 L47 222 L204 222",
  "M56 55 Q165 -14 177 69 Q175 106 108 117 Q200 108 182 185 Q153 258 51 211",
  "M155 26 L40 159 L213 159 M163 67 L163 228",
  "M193 30 H76 L60 125 Q178 68 187 165 Q182 254 54 210",
  "M170 24 Q45 70 57 175 Q80 269 170 207 Q228 95 64 137",
  "M50 39 L204 39 L94 226",
  "M123 119 C-74 16 319 -22 124 118 C-108 263 370 260 123 119",
  "M175 109 C31 201 26 0 136 35 Q231 35 127 226",
];

async function sketchTest(p) {
  const results = await p.evaluate((paths) => {
    const all = [];
    for (const [scale, xx, yy] of [
      [1, 0, 0],
      [0.56, 0, 0],
      [0.55, 115, 110],
    ]) {
      const row = [];
      for (const d of paths) {
        document.querySelector("[data-action=clear],#clear").click();
        const pad = document.getElementById("canvas"),
          rect = pad.getBoundingClientRect();
        const path = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "path",
        );
        pad.setPointerCapture = () => {};
        for (const [j, chunk] of d.split("M").filter(Boolean).entries()) {
          path.setAttribute("d", "M" + chunk);
          for (let i = 0; i <= 60; i++) {
            const a = path.getPointAtLength((path.getTotalLength() * i) / 60);
            pad.dispatchEvent(
              new PointerEvent(i ? "pointermove" : "pointerdown", {
                pointerId: 2,
                clientX: rect.left + ((xx + scale * a.x) * rect.width) / 256,
                clientY: rect.top + ((yy + scale * a.y) * rect.height) / 256,
              }),
            );
          }
          pad.dispatchEvent(
            new PointerEvent("lostpointercapture", { pointerId: 2 }),
          );
        }
        row.push(document.getElementById("prediction").textContent.slice(-1));
      }
      all.push(row.join(""));
    }
    return all;
  }, patterns);
  require("node:assert/strict").deepEqual(results, Array(3).fill("0123456789"));
}
module.exports = sketchTest;
