// Match PyTorch's channel-first layout. Padding outside the image is zero.
function patch(x, n, base, row, col, w, k) {
  let sum = 0;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++, k++) {
      const y = row + dy,
        u = col + dx;
      if (y >= 0 && y < n && u >= 0 && u < n) sum += x[base + y * n + u] * w[k];
    }
  return sum;
}
function block(x, n, w, b) {
  const channels = x.length / (n * n),
    out = new Float32Array((b.length * n * n) / 4);
  for (let f = 0; f < b.length; f++)
    for (let y = 0; y < n; y++)
      for (let u = 0; u < n; u++) {
        let z = b[f];
        for (let c = 0; c < channels; c++)
          z += patch(x, n, c * n * n, y, u, w, 9 * (channels * f + c));
        const i = (((f * n) / 2 + (y >> 1)) * n) / 2 + (u >> 1);
        out[i] = Math.max(out[i], z);
      }
  return out;
}
function dense(x, w, b) {
  return b.map((bias, i) => {
    let s = bias;
    for (let j = 0; j < x.length; j++) s += x[j] * w[i * x.length + j];
    return s;
  });
}
function infer(x, weights) {
  const w = weights;
  if (w.length === 8) x = block(block(x, 28, w[0], w[1]), 14, w[2], w[3]);
  const h = dense(x, w.at(-4), w.at(-3)).map((z) => Math.max(0, z));
  return dense(h, w.at(-2), w.at(-1));
}
if (typeof module !== "undefined") module.exports = { infer };
else start();

function start() {
  const $ = (id) => document.getElementById(id);
  const host = /(^|\.)carlosrcardoza\.uk$/.test(location.hostname);
  const preference = () =>
    host
      ? document.cookie.split("; ").includes("cc_lang=es")
      : localStorage.getItem("cc_lang") === "es";
  let es = preference();
  const t = (en, sp) => (es ? sp : en);
  const paths = [];
  let weights,
    metrics,
    failed = false;
  const pad = $("canvas"),
    ctx = pad.getContext("2d");
  function stroke(context, path, width) {
    context.lineCap = context.lineJoin = "round";
    context.lineWidth = width;
    context.strokeStyle = "#fcfaff";
    context.beginPath();
    context.moveTo(...path[0]);
    for (const p of path) context.lineTo(...p);
    context.stroke();
  }
  const range = (a) =>
    a.reduce(
      ([lo, hi], v) => [Math.min(lo, v), Math.max(hi, v)],
      [Infinity, -Infinity],
    );
  function normalize(width) {
    const pts = paths.flat(),
      [l, r] = range(pts.map((p) => p[0])),
      [u, d] = range(pts.map((p) => p[1]));
    const size = Math.max(r - l, d - u);
    if (size < 9) return null;
    // Rasterize at 4x to give a consistent pen width even to small sketches.
    const buf = document.createElement("canvas");
    buf.width = buf.height = 112;
    const c = buf.getContext("2d");
    const scale = ((20 - width) * 4) / size;
    for (const path of paths)
      stroke(
        c,
        path.map(([x, y]) => [
          56 + (x - (r + l) / 2) * scale,
          56 + (y - (u + d) / 2) * scale,
        ]),
        width * 4,
      );
    return center(c.getImageData(0, 0, 112, 112).data);
  }
  function center(data) {
    const grid = new Float32Array(784);
    let mx = 0,
      my = 0,
      total = 0;
    for (let i = 0; i < 112 * 112; i++) {
      const v = data[4 * i + 3] / 4080,
        x = (i % 112) >> 2,
        y = Math.floor(i / 448);
      grid[y * 28 + x] += v;
      mx += x * v;
      my += y * v;
      total += v;
    }
    const offset = (m) =>
      Math.min(4, Math.max(-4, Math.round(13.5 - m / total)));
    const dx = offset(mx),
      dy = offset(my);
    const centered = new Float32Array(784);
    grid.forEach((v, i) => {
      if (v) centered[i + dx + 28 * dy] = v;
    });
    return centered;
  }
  function rank(x) {
    const a = infer(x, weights),
      b = infer(normalize(3.6), weights);
    const logits = a.map((z, i) => (z + b[i]) / 2);
    const peak = Math.max(...logits);
    const exps = Array.from(logits, (z) => Math.exp(z - peak)),
      sum = exps.reduce((a, b) => a + b);
    return exps.map((e, i) => ({ i, p: e / sum })).sort((a, b) => b.p - a.p);
  }
  function paint() {
    ctx.clearRect(0, 0, 256, 256);
    for (const path of paths) stroke(ctx, path, 13);
    const x = normalize(2.2);
    const top = x && weights ? rank(x).slice(0, 3) : [];
    $("undo").disabled = $("clear").disabled = !paths.length;
    $("prediction").textContent = top.length
      ? t("Prediction: ", "Predicción: ") + top[0].i
      : t("Draw a digit", "Dibuja un dígito");
    $("matches").innerHTML = top
      .map(
        ({ i, p }) =>
          `<div class="score"><b>${i}</b><meter min="0" max="1" value="${p}" aria-label="${i}"></meter><strong>${(100 * p).toFixed(1)}%</strong></div>`,
      )
      .join("");
    $("hint").textContent = top.length
      ? t(
          "Model scores, not a guarantee.",
          "Puntuaciones del modelo, no una garantía.",
        )
      : t(
          "Use the grid or try a sample below.",
          "Usa la cuadrícula o prueba un ejemplo.",
        );
    if (top.length && top[0].p < 0.75)
      $("hint").textContent = t(
        "Close call. Try redrawing the digit.",
        "Hay dudas. Prueba a dibujarlo otra vez.",
      );
    $("notice").textContent = failed
      ? t(
          "Model unavailable. Reload to retry.",
          "Modelo no disponible. Recarga para reintentar.",
        )
      : weights
        ? ""
        : t("Loading model…", "Cargando modelo…");
  }
  function show() {
    document.documentElement.lang = t("en", "es");
    $("lang").textContent = t("Español", "English");
    $("tag").textContent = t("Handwriting lab", "Laboratorio de escritura");
    $("intro").textContent = t(
      "Write one digit from 0 to 9. Lift your finger or mouse to see the result.",
      "Traza un número del 0 al 9. Levanta el dedo o suelta el ratón para ver el resultado.",
    );
    $("note").textContent = t(
      "Your drawing stays in this browser.",
      "Tu dibujo se queda en este navegador.",
    );
    $("clear").textContent = t("Clear", "Borrar");
    $("undo").textContent = t("Undo", "Deshacer");
    $("example").textContent = t("Example 7", "Ejemplo 7");
    pad.setAttribute(
      "aria-label",
      t("Draw a single digit", "Traza un solo dígito"),
    );
    $("rank").textContent = t("Top matches", "Mejores coincidencias");
    $("model").textContent = metrics
      ? (metrics.winner === "dense" ? "MLP" : "CNN") +
        " · " +
        metrics.test +
        "% " +
        t(
          "on MNIST test images, not live sketches.",
          "en imágenes de prueba MNIST, no en dibujos en vivo.",
        )
      : "";
    paint();
  }
  const point = (e) => {
    const rect = pad.getBoundingClientRect();
    return [
      ((e.clientX - rect.left) * 256) / rect.width,
      ((e.clientY - rect.top) * 256) / rect.height,
    ];
  };
  let active = null;
  pad.onpointerdown = (e) => {
    if (active !== null || e.button !== 0) return;
    active = e.pointerId;
    pad.setPointerCapture(active);
    paths.push([point(e)]);
  };
  pad.onpointermove = (e) => {
    if (active !== e.pointerId || !paths.length) return;
    const path = paths.at(-1),
      p = point(e);
    stroke(ctx, [path.at(-1), p], 13);
    path.push(p);
  };
  pad.onlostpointercapture = (e) => {
    if (active !== e.pointerId) return;
    active = null;
    if (paths.at(-1)?.length === 1) paths.pop();
    paint();
  };
  $("example").onclick = () => {
    active = null;
    paths.splice(0, paths.length, [
      [65, 46],
      [194, 46],
      [105, 218],
    ]);
    paint();
  };
  $("undo").onclick = () => {
    active = null;
    paths.pop();
    paint();
  };
  $("clear").onclick = () => {
    active = null;
    paths.length = 0;
    paint();
  };
  $("lang").onclick = () => {
    es = !es;
    if (host)
      document.cookie =
        "cc_lang=" +
        t("en", "es") +
        "; Domain=carlosrcardoza.uk; Path=/; Max-Age=31536000; Secure; SameSite=Lax";
    else localStorage.setItem("cc_lang", t("en", "es"));
    show();
  };
  window.addEventListener("focus", () => {
    if (es !== preference()) {
      es = preference();
      show();
    }
  });
  show();
  fetch("model.json", { cache: "no-cache" })
    .then((r) => r.json())
    .then((m) => {
      weights = m.weights.map((a) => Float32Array.from(a, (z) => z / m.scale));
      metrics = m;
      show();
    })
    .catch(() => {
      failed = true;
      show();
    });
}
