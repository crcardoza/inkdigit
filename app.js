const $ = (id) => document.getElementById(id);
const key = "inkdigit";
const host = /(^|\.)carlosrcardoza\.uk$/.test(location.hostname);
function preference() {
  return host
    ? document.cookie.split("; ").includes("cc_lang=es")
    : localStorage.getItem("cc_lang") === "es";
}
let es = preference();
const t = (en, sp) => (es ? sp : en);
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const money = (n) =>
  new Intl.NumberFormat(es ? "es-US" : "en-US", {
    style: "currency",
    currency: "USD",
  }).format(n / 100);
const btn = (action, label, value = "", alt = false) =>
  `<button type="button" data-action="${action}" data-id="${esc(value)}" class="${alt ? "alt" : ""}">${label}</button>`;
const notice = (text) => ($("notice").textContent = text);
function show() {
  document.documentElement.lang = es ? "es" : "en";
  $("lang").textContent = t("Español", "English");
  $("tag").textContent = t("Image recognition", "Reconocimiento de imágenes");
  $("intro").textContent = t(
    "Draw a digit and inspect the closest image matches.",
    "Dibuja un dígito y observa las imágenes más parecidas.",
  );
  $("note").textContent = t(
    "Portfolio demo · Use fictional data only.",
    "Demo del portafolio · Usa solo datos ficticios.",
  );
  notice("");
  const drafts = [...document.querySelectorAll("input,select")]
    .filter((e) => e.id && e.type !== "file")
    .map((e) => [e.id, e.value]);
  render();
  for (const [id, value] of drafts) if ($(id)) $(id).value = value;
}
$("lang").onclick = () => {
  es = !es;
  const lang = t("en", "es");
  if (host)
    document.cookie =
      "cc_lang=" +
      lang +
      "; Domain=carlosrcardoza.uk; Path=/; Max-Age=31536000; Secure; SameSite=Lax";
  else localStorage.setItem("cc_lang", lang);
  show();
};
window.addEventListener("focus", () => {
  if (es !== preference()) {
    es = preference();
    show();
  }
});
function failure() {
  notice(
    t(
      "Could not complete this action. Check inputs or try again later.",
      "No se pudo completar la acción. Revisa los datos o vuelve a intentarlo.",
    ),
  );
}
$("stage").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-action]");
  if (!b) return;
  notice("");
  try {
    await action(b.dataset.action, b.dataset.id);
  } catch {
    failure();
  }
});
$("stage").addEventListener("submit", async (e) => {
  e.preventDefault();
  notice("");
  const b = e.target.querySelector("button:not([type=button])");
  if (b) b.disabled = true;
  try {
    await action(e.target.dataset.form, new FormData(e.target));
  } catch {
    failure();
  } finally {
    if (b) b.disabled = false;
  }
});
function bindDrawing(canvas, finish) {
  const ctx = canvas.getContext("2d");
  let points = [];
  function point(e) {
    const box = canvas.getBoundingClientRect();
    return [
      Math.round(((e.clientX - box.left) * canvas.width) / box.width),
      Math.round(((e.clientY - box.top) * canvas.height) / box.height),
    ];
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    points = [point(e)];
    stroke(ctx, points, color, size);
  };
  canvas.onpointermove = (e) => {
    if (!points.length || points.length >= 800) return;
    const next = point(e);
    stroke(ctx, [points.at(-1), next], color, size);
    points.push(next);
  };
  canvas.onlostpointercapture = () => {
    if (points.length) finish(points);
    points = [];
  };
}
function stroke(ctx, points, ink, width) {
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.lineWidth = width;
  ctx.strokeStyle = ink;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const pt of points) ctx.lineTo(...pt);
  ctx.stroke();
}
const color = "white",
  size = 29;
let model, result, backup;
function render() {
  $("stage").innerHTML =
    `<div class="pair"><section><canvas width="256" height="256" style="background:#101727;max-width:380px;margin:auto" id="canvas"></canvas><div class="tools">${btn("clear", t("Clear", "Borrar"), "", true)}${btn("example", t("Example 7", "Ejemplo 7"))}</div></section><section><small>5-NN · UCI Digits</small><h2 id="prediction"></h2><div id="matches" class="tools"></div><p>${t("Draw one large centered digit. The five nearest samples vote. This is an educational model.", "Dibuja un dígito grande y centrado. Votan los cinco ejemplos más cercanos. Modelo educativo.")}</p></section></div>`;
  if (backup) $("canvas").getContext("2d").putImageData(backup, 0, 0);
  bindDrawing($("canvas"), predict);
  paint();
}
function predict() {
  backup = $("canvas").getContext("2d").getImageData(0, 0, 256, 256);
  const pixels = Array(64).fill(0);
  for (let i = 0; i < 65536; i++)
    pixels[Math.floor(i / 8192) * 8 + Math.floor((i % 256) / 32)] +=
      backup.data[i * 4 + 3] / (255 * 64);
  if (!model) return;
  result = model
    .map(([digit, v]) => ({
      digit,
      v,
      d: v.reduce((s, x, i) => s + (x - pixels[i]) ** 2, 0),
    }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 5);
  paint();
}
function paint() {
  const votes = Array(10).fill(0);
  for (const r of result || []) votes[r.digit]++;
  $("prediction").textContent = result
    ? t("Prediction: ", "Predicción: ") + votes.indexOf(Math.max(...votes))
    : t("Draw a digit", "Dibuja un dígito");
  $("matches").innerHTML = (result || [])
    .map(
      (r) =>
        `<div><div style="display:grid;grid-template-columns:repeat(8,6px)">${r.v.map((x) => `<i style="background:rgba(20,35,70,${x / 16});height:6px"></i>`).join("")}</div>${r.digit}</div>`,
    )
    .join("");
}
async function action(a) {
  backup = result = null;
  render();
  if (a === "example") {
    const ctx = $("canvas").getContext("2d");
    ctx.fillStyle = "white";
    const v = (await ready).find((row) => row[0] === 7)[1];
    v.forEach((x, i) => {
      ctx.globalAlpha = x / 16;
      ctx.fillRect((i % 8) * 32, Math.floor(i / 8) * 32, 32, 32);
    });
    ctx.globalAlpha = 1;
    predict();
  }
}
const ready = fetch("model.json")
  .then((r) => r.json())
  .then((rows) => {
    model = rows;
    if (backup) predict();
    return rows;
  });
ready.catch(failure);
show();
