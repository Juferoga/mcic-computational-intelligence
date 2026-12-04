// Módulos de marco del proyecto: gráficos con las cifras reales (src/datos.json, generado por exportar_datos.py),
// el simulador del modelo difuso de la semilla 11 y la partición de Ruspini interactiva.
// El motor llama montar(el), entrar(el, paso), paso(el, n) y salir(el) si existen.
import gsap from "gsap";
import datos from "./datos.json";

const reducido = matchMedia("(prefers-reduced-motion: reduce)").matches;
const NS = "http://www.w3.org/2000/svg";
const dur = (s) => (reducido ? 0 : s);

const COLOR = {
  mayoritaria: "var(--ud-plata)",
  logistica: "var(--ud-azur)",
  gboosting: "var(--ud-oro)",
  difuso_sin_evolucion: "var(--ud-sable)",
  difuso_evolutivo: "var(--ud-rojo)",
};
const NOMBRE = {
  mayoritaria: "Azar",
  logistica: "Reg. logística",
  gboosting: "Gradient boosting",
  difuso_sin_evolucion: "Reglas sin evolución",
  difuso_evolutivo: "Reglas evolucionadas",
};
const coma = (v, n = 3) => v.toFixed(n).replace(".", ",");
const pct = (v, n = 1) => coma(v * 100, n) + " %";

function nodo(tag, attrs = {}, padre, texto) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (texto !== undefined) e.textContent = texto;
  padre?.appendChild(e);
  return e;
}
const escala = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);

// Lienzo SVG estándar del marco: 640 × 430 con área de trazado [x0, x1] × [y0, y1].
function lienzo(el, { titulo, alto = 430 } = {}) {
  const fig = el.querySelector("figure.grafico");
  fig.innerHTML = "";
  const svg = nodo("svg", { viewBox: `0 0 640 ${alto}`, role: "img" }, fig);
  if (titulo) nodo("text", { class: "t-titulo", x: 0, y: 22, "font-size": 21 }, svg, titulo);
  return svg;
}

function ejeY(svg, y, ticks, fmt, x0 = 60, x1 = 625) {
  const g = nodo("g", {}, svg);
  for (const t of ticks) {
    nodo("line", { class: "rejilla", x1: x0, x2: x1, y1: y(t), y2: y(t) }, g);
    nodo("text", { x: x0 - 8, y: y(t) + 5, "text-anchor": "end", "font-size": 15 }, g, fmt(t));
  }
  return g;
}

function leyenda(svg, items, x = 60, y = 48, paso = 150) {
  items.forEach(([txt, color, discontinua], i) => {
    const g = nodo("g", { transform: `translate(${x + (i % 4) * paso}, ${y + Math.floor(i / 4) * 22})` }, svg);
    nodo("line", { x1: 0, x2: 22, y1: -5, y2: -5, stroke: color, "stroke-width": 4, "stroke-dasharray": discontinua ? "5 4" : "none" }, g);
    nodo("text", { x: 28, y: 0, "font-size": 14.5 }, g, txt);
  });
}

// Barras agrupadas: cats (etiquetas del eje x), series [{nombre, color, valores}]. Cada grupo es un .barra con
// data-orden = índice + 1, así un paso puede resaltar un grupo.
function barras(el, { titulo, cats, series, max, ticks, fmtEje, fmtValor, y0 = 370, y1 = 70, linea, rotulos = true }) {
  const svg = lienzo(el, { titulo });
  const y = escala(0, max, y0, y1);
  ejeY(svg, y, ticks, fmtEje);
  const x0 = 70, ancho = 545, grupo = ancho / cats.length, hueco = grupo * 0.2;
  const bw = (grupo - hueco) / series.length;
  cats.forEach((c, i) => {
    const g = nodo("g", { class: "barra", "data-orden": i + 1 }, svg);
    series.forEach((s, j) => {
      const v = s.valores[i];
      if (v == null) return;
      const x = x0 + i * grupo + hueco / 2 + j * bw;
      nodo("rect", { x, width: bw - 3, y: y(v), height: y0 - y(v), style: `fill:${s.colores?.[i] || s.color}`, "data-y": y(v), "data-h": y0 - y(v) }, g);
      if (rotulos) nodo("text", { class: "t-fuerte", x: x + (bw - 3) / 2, y: y(v) - 7, "text-anchor": "middle", "font-size": series.length > 2 ? 12.5 : 15 }, g, fmtValor(v));
    });
    const etq = Array.isArray(c) ? c : [c];
    etq.forEach((t, k) => nodo("text", { x: x0 + i * grupo + grupo / 2, y: y0 + 22 + k * 17, "text-anchor": "middle", "font-size": 15 }, g, t));
  });
  nodo("line", { class: "eje-linea", x1: 60, x2: 625, y1: y0, y2: y0 }, svg);
  if (linea) {
    const g = nodo("g", { class: "referencia" }, svg);
    nodo("line", { x1: 60, x2: 625, y1: y(linea.valor), y2: y(linea.valor), stroke: "var(--ud-rojo)", "stroke-width": 2.5, "stroke-dasharray": "7 5" }, g);
    nodo("text", { x: linea.izq ? 72 : 622, y: y(linea.valor) - 8, "text-anchor": linea.izq ? "start" : "end", "font-size": 14, fill: "var(--ud-rojo-osc)", style: "paint-order:stroke;stroke:#fff;stroke-width:5px;stroke-linejoin:round" }, g, linea.texto);
  }
  if (series.length > 1 && series[0].nombre) leyenda(svg, series.map((s) => [s.nombre, s.color]), 70, 46, 170);
  return svg;
}

function crecer(el) {
  const rs = [...el.querySelectorAll(".barra rect")];
  rs.forEach((r, i) => {
    const yf = +r.dataset.y, h = +r.dataset.h;
    gsap.fromTo(r, { attr: { y: yf + h, height: 0 } }, { attr: { y: yf, height: h }, duration: dur(0.8), ease: "power3.out", delay: dur(0.4 + i * 0.03), overwrite: true });
  });
}
function resaltar(el, n) {
  const gs = el.querySelectorAll(".barra");
  for (const g of gs) g.classList.toggle("apagada", n > 0 && n <= gs.length && +g.dataset.orden !== n);
}
// Paso n: resalta el grupo n; si el marco tiene más pasos de texto que grupos, después del último no resalta nada.
const conBarras = (construir) => ({
  montar: construir,
  entrar(el, paso) { crecer(el); this.paso(el, paso); },
  paso(el, n) {
    if (el.dataset.resaltar === "acumulado") { for (const g of el.querySelectorAll(".barra")) g.classList.toggle("apagada", +g.dataset.orden > n + 1); return; }
    resaltar(el, +el.dataset.resaltar ? n : 0);
  },
});

function trazar(el) {
  for (const p of el.querySelectorAll("path.serie")) {
    const L = p.getTotalLength();
    gsap.fromTo(p, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: dur(1.4), ease: "power2.out", delay: dur(0.4), overwrite: true });
  }
}
const camino = (pts) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");

// ------------------------------------------------------------------ datos y exploración
const ANIOS = Object.keys(datos.prevalencia_anio);

const prevalencia = conBarras((el) => {
  const vals = [...ANIOS.map((a) => datos.prevalencia_anio[a]), datos.prueba.prevalencia];
  barras(el, {
    titulo: "Prevalencia de commits riesgosos por año",
    cats: [...ANIOS, ["2026", "(prueba)"]],
    series: [{ color: "var(--ud-azur)", colores: vals.map((_, i) => (i === vals.length - 1 ? "var(--ud-rojo)" : "var(--ud-azur)")), valores: vals }],
    max: 0.05, ticks: [0, 0.01, 0.02, 0.03, 0.04, 0.05], fmtEje: (t) => pct(t, 0), fmtValor: (v) => pct(v, 1),
  });
});

const quintiles = conBarras((el) => {
  const q = datos.quintiles;
  barras(el, {
    titulo: "Porcentaje de riesgosos según el tamaño del cambio (2019 a 2025)",
    cats: [["muy", "chicos"], "chicos", "medianos", "grandes", ["muy", "grandes"]],
    series: [
      { nombre: "líneas añadidas", color: "var(--ud-rojo)", valores: q.lineas_add },
      { nombre: "archivos", color: "var(--ud-oro)", valores: q.n_archivos },
      { nombre: "líneas borradas", color: "var(--ud-azur)", valores: q.lineas_del },
    ],
    max: 0.13, ticks: [0, 0.03, 0.06, 0.09, 0.12], fmtEje: (t) => pct(t, 0), fmtValor: (v) => pct(v, 1),
  });
});

const deriva = {
  montar(el) {
    const svg = lienzo(el, { titulo: "Deriva de las covariables, 2019–2025" });
    const anios = Object.keys(datos.deriva);
    const x = escala(0, anios.length - 1, 80, 600);
    const bloques = [
      { clave: "reviewed", nombre: "Reviewed-by por commit", color: "var(--ud-azur)", d: [0.3, 0.8], ticks: [0.4, 0.6, 0.8], y0: 210, y1: 60, fmt: (v) => coma(v, 2) },
      { clave: "es_fix", nombre: "fracción de correcciones", color: "var(--ud-oro)", d: [0.12, 0.2], ticks: [0.12, 0.16, 0.2], y0: 390, y1: 250, fmt: (v) => pct(v, 0) },
    ];
    for (const b of bloques) {
      const y = escala(b.d[0], b.d[1], b.y0, b.y1);
      ejeY(svg, y, b.ticks, b.fmt, 70);
      nodo("text", { x: 80, y: b.y1 - 12, "font-size": 16, class: "t-fuerte" }, svg, b.nombre);
      const pts = anios.map((a, i) => [x(i), y(datos.deriva[a][b.clave])]);
      nodo("path", { class: "serie", d: camino(pts), fill: "none", stroke: b.color, "stroke-width": 4 }, svg);
      pts.forEach(([px, py], i) => {
        nodo("circle", { cx: px, cy: py, r: 5, fill: b.color }, svg);
        if (i === 0 || i === pts.length - 1) nodo("text", { x: px, y: py - 12, "text-anchor": "middle", "font-size": 14, class: "t-fuerte" }, svg, b.fmt(datos.deriva[anios[i]][b.clave]));
      });
    }
    anios.forEach((a, i) => nodo("text", { x: x(i), y: 418, "text-anchor": "middle", "font-size": 15 }, svg, a));
  },
  entrar: trazar,
};

// ------------------------------------------------------------------ modelo difuso
const M = datos.modelo;
const TERM = ["bajo", "medio", "alto"];
const ETQ_VAR = { lineas_add: "líneas añadidas", lineas_del: "líneas borradas", n_archivos: "archivos", n_subsistemas: "partes del kernel" };

function aZ(variable, x) {
  const t = M.cdf[variable];
  if (x <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) {
    if (x <= t[i][0]) {
      const [xa, za] = t[i - 1], [xb, zb] = t[i];
      return za + ((x - xa) / (xb - xa)) * (zb - za);
    }
  }
  return t[t.length - 1][1];
}
function mus(z, [a, b, c]) {
  const e = 1e-9, cl = (v) => Math.max(0, Math.min(1, v));
  return { bajo: cl((b - z) / (b - a + e)), medio: cl(Math.min((z - a) / (b - a + e), (c - z) / (c - b + e))), alto: cl((z - b) / (c - b + e)) };
}
function evaluar(valores) {
  const mu = {};
  for (const v of M.variables) mu[v] = mus(aZ(v, valores[v]), M.vertices[v]);
  let noRiesgo = 1;
  const reglas = M.reglas.map((r) => {
    const act = r.ants.reduce((p, [v, t]) => p * mu[v][t], 1);
    noRiesgo *= 1 - r.peso * act;
    return { act, aporte: r.peso * act };
  });
  return { mu, reglas, s: 1 - noRiesgo };
}

const ruspini = {
  montar(el) {
    const svg = lienzo(el, { titulo: "", alto: 400 });
    const x = escala(0, 1, 60, 620), y = escala(0, 1, 330, 60);
    ejeY(svg, y, [0, 0.5, 1], (t) => coma(t, 1));
    nodo("line", { class: "eje-linea", x1: 60, x2: 620, y1: 330, y2: 330 }, svg);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) nodo("text", { x: x(t), y: 352, "text-anchor": "middle", "font-size": 14 }, svg, coma(t, 2));
    nodo("text", { x: 340, y: 380, "text-anchor": "middle", "font-size": 15 }, svg, "z = posición en la distribución de entrenamiento (cuantil)");
    const colores = { bajo: "var(--ud-azur)", medio: "var(--ud-oro)", alto: "var(--ud-rojo)" };
    const curvas = {};
    for (const t of TERM) curvas[t] = nodo("path", { fill: "none", stroke: colores[t], "stroke-width": 4.5 }, svg);
    const rotulos = {};
    for (const t of TERM) rotulos[t] = nodo("text", { "font-size": 17, class: "t-fuerte", fill: colores[t] }, svg, t);
    const cursor = nodo("line", { x1: 0, x2: 0, y1: 60, y2: 330, stroke: "var(--ud-sable)", "stroke-width": 2, "stroke-dasharray": "4 4" }, svg);
    const puntos = TERM.map((t) => nodo("circle", { r: 7, fill: colores[t], stroke: "#fff", "stroke-width": 2 }, svg));

    const sel = el.querySelector("[data-variable]");
    const rango = el.querySelector("input[type=range]");
    const salida = el.querySelector("[data-salida]");
    const lectura = el.querySelector("[data-lectura]");
    let variable = "lineas_add";

    const dibujar = () => {
      const [a, b, c] = M.vertices[variable];
      const pts = (f) => camino(Array.from({ length: 201 }, (_, i) => { const z = i / 200; return [x(z), y(f(mus(z, [a, b, c])))]; }));
      for (const t of TERM) curvas[t].setAttribute("d", pts((m) => m[t]));
      const pos = { bajo: Math.max(0.02, a / 2), medio: b, alto: Math.min(0.97, (b + c) / 2 + 0.03) };
      for (const t of TERM) { rotulos[t].setAttribute("x", x(pos[t]) - 18); rotulos[t].setAttribute("y", 52 + (t === "medio" ? 0 : 0)); }
      const tabla = M.cdf[variable];
      const max = tabla[tabla.length - 1][0];
      const xs = Math.round(Math.expm1((+rango.value / 1000) * Math.log1p(Math.min(max, 3000))));
      const z = aZ(variable, xs);
      const m = mus(z, [a, b, c]);
      cursor.setAttribute("x1", x(z)); cursor.setAttribute("x2", x(z));
      TERM.forEach((t, i) => { puntos[i].setAttribute("cx", x(z)); puntos[i].setAttribute("cy", y(m[t])); });
      salida.textContent = `${ETQ_VAR[variable]} = ${xs.toLocaleString("de-DE")}  →  z = ${coma(z, 3)}`;
      lectura.innerHTML = TERM.map((t) => `<span style="--c:${colores[t]}"><b>${t}</b> ${coma(m[t], 2)}</span>`).join("");
      el.querySelector("[data-vertices]").textContent = `a = ${coma(a, 3)} · b = ${coma(b, 3)} · c = ${coma(c, 3)}`;
    };
    sel.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-v]");
      if (!b) return;
      variable = b.dataset.v;
      for (const o of sel.querySelectorAll("button")) o.classList.toggle("activo", o === b);
      dibujar();
    });
    rango.addEventListener("input", dibujar);
    dibujar();
  },
};

const PRESETS = {
  typo: { lineas_add: 1, lineas_del: 1, n_archivos: 1, n_subsistemas: 1 },
  nuevo: { lineas_add: 420, lineas_del: 0, n_archivos: 6, n_subsistemas: 1 },
  amplio: { lineas_add: 60, lineas_del: 3, n_archivos: 9, n_subsistemas: 3 },
  limpieza: { lineas_add: 0, lineas_del: 250, n_archivos: 4, n_subsistemas: 1 },
};
const RANGO = { lineas_add: [0, 3000, true], lineas_del: [0, 3000, true], n_archivos: [1, 40, false], n_subsistemas: [0, 6, false] };
const aPos = (v, [lo, hi, log]) => (log ? Math.round((Math.log1p(v) / Math.log1p(hi)) * 1000) : v);
const aValor = (p, [lo, hi, log]) => (log ? Math.round(Math.expm1((p / 1000) * Math.log1p(hi))) : +p);

const simulador = {
  montar(el) {
    const ctrl = el.querySelector(".controles");
    for (const v of M.variables) {
      const [lo, hi, log] = RANGO[v];
      ctrl.insertAdjacentHTML("beforeend", `<label class="control"><span>${ETQ_VAR[v]} <b data-val="${v}"></b></span><input type="range" id="sim-${v}" data-var="${v}" min="${log ? 0 : lo}" max="${log ? 1000 : hi}" step="1" /></label>`);
    }
    const filas = el.querySelector(".reglas-sim");
    M.reglas.forEach((r, i) => {
      const txt = r.ants.map(([v, t]) => `${ETQ_VAR[v]} es <i>${t}</i>`).join(" Y ");
      filas.insertAdjacentHTML("beforeend", `<div class="fila-regla"><span class="rid">R${i + 1}</span><span class="rtxt">SI ${txt}</span><span class="rpeso">w = ${coma(r.peso, 2)}</span><span class="rbar"><i></i></span><span class="ract"></span></div>`);
    });
    const valores = { ...PRESETS.nuevo };
    const pintar = () => {
      const res = evaluar(valores);
      for (const v of M.variables) el.querySelector(`[data-val="${v}"]`).textContent = valores[v].toLocaleString("de-DE");
      [...filas.children].forEach((f, i) => {
        f.querySelector(".rbar i").style.width = `${(res.reglas[i].act * 100).toFixed(1)}%`;
        f.querySelector(".ract").textContent = `μ = ${coma(res.reglas[i].act, 2)}`;
        f.classList.toggle("dormida", res.reglas[i].act < 0.01);
      });
      el.querySelector("[data-puntaje]").textContent = coma(res.s, 3);
      el.querySelector(".medidor i").style.width = `${(res.s * 100).toFixed(1)}%`;
      el.querySelector("[data-formula]").textContent = "s = 1 − " + res.reglas.map((r) => `(1 − ${coma(r.aporte, 2)})`).join("·");
    };
    const sincronizar = () => { for (const v of M.variables) el.querySelector(`#sim-${v}`).value = aPos(valores[v], RANGO[v]); pintar(); };
    ctrl.addEventListener("input", (e) => { const v = e.target.dataset.var; if (!v) return; valores[v] = aValor(+e.target.value, RANGO[v]); pintar(); });
    el.querySelector(".presets").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-preset]");
      if (!b) return;
      Object.assign(valores, PRESETS[b.dataset.preset]);
      for (const o of el.querySelectorAll(".presets button")) o.classList.toggle("activo", o === b);
      sincronizar();
    });
    sincronizar();
  },
};

// ------------------------------------------------------------------ experimentación
const convergencia = {
  montar(el) {
    const svg = lienzo(el, { titulo: "Aptitud por generación (ventana 2025, 5 semillas)" });
    const x = escala(0, 139, 70, 620), y = escala(0.06, 0.18, 370, 70);
    ejeY(svg, y, [0.06, 0.09, 0.12, 0.15, 0.18], (t) => coma(t, 2), 70);
    nodo("line", { class: "eje-linea", x1: 70, x2: 620, y1: 370, y2: 370 }, svg);
    for (const g of [0, 20, 40, 60, 80, 100, 120, 139]) nodo("text", { x: x(g), y: 392, "text-anchor": "middle", "font-size": 14 }, svg, g === 139 ? "140" : g);
    nodo("text", { x: 345, y: 418, "text-anchor": "middle", "font-size": 15 }, svg, "generación");
    for (const h of Object.values(datos.convergencia)) {
      nodo("path", { class: "serie", d: camino(h.map(([g, , med]) => [x(g), y(med)])), fill: "none", stroke: "var(--ud-azur)", "stroke-width": 2, "stroke-dasharray": "none", opacity: 0.7 }, svg);
      nodo("path", { class: "serie", d: camino(h.map(([g, mejor]) => [x(g), y(mejor)])), fill: "none", stroke: "var(--ud-rojo)", "stroke-width": 3 }, svg);
    }
    leyenda(svg, [["mejor individuo", "var(--ud-rojo)"], ["mediana de la población", "var(--ud-azur)"]], 80, 50, 190);
  },
  entrar: trazar,
};

const sensibilidad = {
  montar(el) {
    const svg = lienzo(el, { titulo: "AUC-PR medio en validación (3 ventanas)" });
    const reglas = [5, 10, 15], muts = [0.05, 0.15, 0.3];
    const vals = datos.sensibilidad.map((s) => s[2]);
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const cw = 150, ch = 95, x0 = 170, y0 = 80;
    muts.forEach((m, j) => nodo("text", { x: x0 + j * cw + cw / 2, y: y0 - 14, "text-anchor": "middle", "font-size": 16 }, svg, `mutación ${coma(m, 2)}`));
    reglas.forEach((r, i) => nodo("text", { x: x0 - 14, y: y0 + i * ch + ch / 2 + 6, "text-anchor": "end", "font-size": 16 }, svg, `máx. ${r} reglas`));
    datos.sensibilidad.forEach(([r, m, v]) => {
      const i = reglas.indexOf(r), j = muts.indexOf(m);
      const t = (v - lo) / (hi - lo);
      const g = nodo("g", { class: "celda" }, svg);
      nodo("rect", { x: x0 + j * cw + 3, y: y0 + i * ch + 3, width: cw - 6, height: ch - 6, rx: 6, fill: `color-mix(in srgb, var(--ud-azur) ${Math.round(12 + t * 78)}%, #fff)` }, g);
      nodo("text", { x: x0 + j * cw + cw / 2, y: y0 + i * ch + ch / 2 + 8, "text-anchor": "middle", "font-size": 22, class: "t-fuerte", fill: t > 0.55 ? "#fff" : "var(--ud-sable)", style: t > 0.55 ? "fill:#fff" : "" }, g, coma(v, 4));
      if (r === 15 && m === 0.05) nodo("rect", { x: x0 + j * cw + 1, y: y0 + i * ch + 1, width: cw - 2, height: ch - 2, rx: 7, fill: "none", stroke: "var(--ud-rojo)", "stroke-width": 4 }, svg);
    });
    nodo("text", { x: x0, y: y0 + 3 * ch + 34, "font-size": 15 }, svg, "Recuadro rojo: la configuración congelada (máx. 15 reglas, mutación 0,05).");
  },
  entrar(el) {
    gsap.fromTo(el.querySelectorAll(".celda"), { opacity: 0 }, { opacity: 1, stagger: dur(0.06), duration: dur(0.4), delay: dur(0.3) });
  },
};

// ------------------------------------------------------------------ resultados
const ORDEN = ["mayoritaria", "logistica", "gboosting", "difuso_sin_evolucion", "difuso_evolutivo"];
const comparacion = conBarras((el) => {
  barras(el, {
    titulo: "Puntaje antes (2023 a 2025) y en la prueba (2026)",
    cats: [["Azar"], ["Logística"], ["Gradient", "boosting"], ["Reglas sin", "evolución"], ["Reglas", "evolucionadas"]],
    series: [
      { nombre: "antes", color: "var(--ud-plata)", valores: ORDEN.map((m) => datos.modelos[m].val) },
      { nombre: "prueba 2026", color: "var(--ud-rojo)", colores: ORDEN.map((m) => COLOR[m]), valores: ORDEN.map((m) => datos.modelos[m].test) },
    ],
    max: 0.18, ticks: [0, 0.04, 0.08, 0.12, 0.16], fmtEje: (t) => coma(t, 2), fmtValor: (v) => coma(v, 3),
    linea: { valor: datos.prueba.prevalencia, texto: "azar" },
  });
});

const curvapr = {
  montar(el) {
    const svg = lienzo(el, { titulo: "Precisión contra sensibilidad en 2026 (semilla 11)" });
    const x = escala(0, 1, 70, 620), y = escala(0, 0.5, 370, 70);
    ejeY(svg, y, [0, 0.1, 0.2, 0.3, 0.4, 0.5], (t) => coma(t, 1), 70);
    nodo("line", { class: "eje-linea", x1: 70, x2: 620, y1: 370, y2: 370 }, svg);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) nodo("text", { x: x(t), y: 392, "text-anchor": "middle", "font-size": 14 }, svg, coma(t, 2));
    nodo("text", { x: 345, y: 418, "text-anchor": "middle", "font-size": 15 }, svg, "sensibilidad (recall)");
    nodo("line", { x1: 70, x2: 620, y1: y(datos.prueba.prevalencia), y2: y(datos.prueba.prevalencia), stroke: "var(--ud-rojo)", "stroke-width": 2, "stroke-dasharray": "6 5" }, svg);
    for (const m of ["difuso_sin_evolucion", "logistica", "gboosting", "difuso_evolutivo"]) {
      const pts = datos.curva_pr[m].filter(([r]) => r > 0.004).map(([r, p]) => [x(r), y(Math.min(0.5, p))]);
      nodo("path", { class: "serie", d: camino(pts), fill: "none", stroke: COLOR[m], "stroke-width": m === "difuso_evolutivo" ? 4.5 : 3 }, svg);
    }
    leyenda(svg, ["difuso_evolutivo", "gboosting", "logistica", "difuso_sin_evolucion"].map((m) => [NOMBRE[m], COLOR[m]]), 80, 50, 140);
  },
  entrar: trazar,
};

const pormes = {
  montar(el) {
    const svg = lienzo(el, { titulo: "AUC-PR por mes de 2026 (semilla 11)" });
    const meses = Object.keys(datos.por_mes.difuso_evolutivo);
    const x = escala(0, meses.length - 1, 90, 600), y = escala(0.05, 0.25, 370, 70);
    ejeY(svg, y, [0.05, 0.1, 0.15, 0.2, 0.25], (t) => coma(t, 2), 70);
    nodo("line", { class: "eje-linea", x1: 70, x2: 620, y1: 370, y2: 370 }, svg);
    const NM = ["ene", "feb", "mar", "abr", "may", "jun", "jul"];
    meses.forEach((m, i) => nodo("text", { x: x(i), y: 394, "text-anchor": "middle", "font-size": 15 }, svg, NM[i]));
    for (const m of ["logistica", "gboosting", "difuso_evolutivo"]) {
      const pts = meses.map((k, i) => [x(i), y(datos.por_mes[m][k])]);
      nodo("path", { class: "serie", d: camino(pts), fill: "none", stroke: COLOR[m], "stroke-width": m === "difuso_evolutivo" ? 4.5 : 3 }, svg);
      for (const [px, py] of pts) nodo("circle", { cx: px, cy: py, r: 4.5, fill: COLOR[m] }, svg);
    }
    leyenda(svg, ["difuso_evolutivo", "gboosting", "logistica"].map((m) => [NOMBRE[m], COLOR[m]]), 80, 50, 170);
  },
  entrar: trazar,
};

const assisted = conBarras((el) => {
  const ms = ["logistica", "gboosting", "difuso_evolutivo"];
  barras(el, {
    titulo: "AUC-PR en 2026: con y sin Assisted-by",
    cats: [["Logística"], ["Gradient", "boosting"], ["Difuso-", "evolutivo"]],
    series: [
      { nombre: "sin la etiqueta", color: "var(--ud-azur)", valores: ms.map((m) => datos.assisted[m].sin) },
      { nombre: `con Assisted-by (${datos.assisted_n.toLocaleString("de-DE")} commits)`, color: "var(--ud-oro)", valores: ms.map((m) => datos.assisted[m].con) },
    ],
    max: 0.16, ticks: [0, 0.04, 0.08, 0.12, 0.16], fmtEje: (t) => coma(t, 2), fmtValor: (v) => coma(v, 3),
  });
});

const errores = conBarras((el) => {
  const q = ["Q1", "Q2", "Q3", "Q4", "Q5"];
  barras(el, {
    titulo: "2026: riesgosos que detecta el modelo, según el tamaño",
    cats: [["muy", "chicos"], "chicos", "medianos", "grandes", ["muy", "grandes"]],
    series: [
      { nombre: "riesgosos", color: "var(--ud-plata)", valores: q.map((k) => datos.errores_quintil[k].prev) },
      { nombre: "detectados por el modelo", color: "var(--ud-rojo)", valores: q.map((k) => datos.errores_quintil[k].sens) },
    ],
    max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], fmtEje: (t) => pct(t, 0), fmtValor: (v) => pct(v, 0),
  });
});

const iteracion2 = conBarras((el) => {
  const c = datos.iteracion2.candidatos;
  const claves = ["creciente|originales_10", "deslizante_3a|originales_10", "creciente|ampliadas", "deslizante_3a|ampliadas"];
  barras(el, {
    titulo: "Razón AUC-PR difuso / gradient boosting (validación)",
    cats: [["creciente", "10 variables"], ["deslizante", "10 variables"], ["creciente", "19 variables"], ["deslizante", "19 variables"]],
    series: [{ color: "var(--ud-azur)", valores: claves.map((k) => c[k]) }],
    max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], fmtEje: (t) => coma(t, 2), fmtValor: (v) => coma(v, 3),
    linea: { valor: datos.iteracion2.umbral, texto: `umbral de adopción ${coma(datos.iteracion2.umbral, 3)} (iteración 1)` },
  });
});

const friedman = {
  montar(el) {
    const svg = lienzo(el, { titulo: "Rangos medios de AUC-PR (4 bloques) y diferencia crítica" });
    const f = datos.friedman;
    const x = escala(1, 5, 90, 590);
    nodo("line", { class: "eje-linea", x1: x(1), x2: x(5), y1: 120, y2: 120 }, svg);
    for (let r = 1; r <= 5; r++) {
      nodo("line", { x1: x(r), x2: x(r), y1: 112, y2: 128, stroke: "var(--ud-plata)", "stroke-width": 2 }, svg);
      nodo("text", { x: x(r), y: 104, "text-anchor": "middle", "font-size": 16 }, svg, r);
    }
    nodo("text", { x: x(1), y: 72, "font-size": 15 }, svg, "mejor ←");
    nodo("text", { x: x(5), y: 72, "font-size": 15, "text-anchor": "end" }, svg, "→ peor");
    const cd = nodo("g", { class: "cd" }, svg);
    nodo("line", { x1: x(1), x2: x(1 + f.cd_nemenyi), y1: 158, y2: 158, stroke: "var(--ud-rojo)", "stroke-width": 5 }, cd);
    nodo("text", { x: x(1) + 10, y: 150, "font-size": 15, fill: "var(--ud-rojo-osc)" }, cd, `CD = ${coma(f.cd_nemenyi, 2)}`);
    const orden = Object.entries(f.rango_medio).sort((a, b) => a[1] - b[1]);
    orden.forEach(([m, rango], i) => {
      const yy = 236 + i * 38;
      const g = nodo("g", { class: "barra", "data-orden": i + 1 }, svg);
      nodo("polyline", { points: `${x(rango)},120 ${x(rango)},${yy} ${rango < 3 ? 70 : 610},${yy}`, fill: "none", stroke: COLOR[m], "stroke-width": 3 }, g);
      nodo("circle", { cx: x(rango), cy: 120, r: 8, fill: COLOR[m] }, g);
      nodo("text", { x: rango < 3 ? 74 : 606, y: yy - 8, "text-anchor": rango < 3 ? "start" : "end", "font-size": 16, class: "t-fuerte" }, g, `${NOMBRE[m]} · ${coma(rango, 2)}`);
    });
    nodo("text", { x: 0, y: 425, "font-size": 15 }, svg, `Friedman: χ² = ${coma(f.estadistico, 1)}, p = ${coma(f.p, 4)} · CD = diferencia crítica de Nemenyi.`);
  },
};

// Partición temporal: no tiene datos, solo resalta la fila del paso.
const particion = {
  paso(el, n) { for (const g of el.querySelectorAll("[data-fila]")) g.classList.toggle("apagada", n > 0 && +g.dataset.fila !== n); },
};

export const modulos = { prevalencia, quintiles, deriva, ruspini, simulador, convergencia, sensibilidad, comparacion, curvapr, pormes, assisted, errores, iteracion2, friedman, particion };

// =================================================================== escenas de la sustentación
// Trazos: en el paso n se dibujan los path.dibujar con data-trazo="n" (arcos Fixes:, flechas).
function dibujarTrazos(el, n) {
  for (const p of el.querySelectorAll("path.dibujar")) {
    const L = p.getTotalLength();
    const ver = +p.dataset.trazo <= n;
    gsap.to(p, { strokeDasharray: L, strokeDashoffset: ver ? 0 : L, duration: dur(ver ? 1.1 : 0), ease: "power2.inOut", delay: dur(ver ? 0.25 : 0), overwrite: true });
  }
}
const trazos = {
  montar(el) { for (const p of el.querySelectorAll("path.dibujar")) { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; } },
  entrar(el, paso) { dibujarTrazos(el, paso); },
  paso(el, n) { dibujarTrazos(el, n); },
};

// Escalera de cambios hacia la mejor configuración.
const escalera = conBarras((el) => {
  const e = datos.escalera;
  barras(el, {
    titulo: "Puntaje antes de la prueba, cambio a cambio",
    cats: [["sin", "evolución"], ["evolucionar"], ["menos", "mutación"], ["más", "modelos"], ["elegida", "(15 reglas)"], ["promedio de", "5 repeticiones"]],
    series: [{ color: "var(--ud-azur)", colores: e.map((_, i) => (i === 0 ? "var(--ud-sable)" : i === 4 ? "var(--ud-rojo)" : "var(--ud-azur)")), valores: e.map((x) => x[1]) }],
    max: 0.18, ticks: [0, 0.04, 0.08, 0.12, 0.16], fmtEje: (t) => coma(t, 2), fmtValor: (v) => coma(v, 4),
    linea: { valor: datos.escalera_gb, texto: `mejor modelo clásico ${coma(datos.escalera_gb, 4)}`, izq: true },
  });
});

// El simulador también se recorre por pasos: cada paso carga un commit de ejemplo.
const PASOS_SIM = ["typo", "nuevo", "amplio"];
simulador.pasos = 3;
simulador.paso = function (el, n) {
  const b = n > 0 && el.querySelector(`.presets button[data-preset="${PASOS_SIM[n - 1]}"]`);
  if (b) b.click();
};
simulador.entrar = function (el, paso) { this.paso(el, paso); };

// Ruspini: al llegar, el cursor barre la escala para ver cómo cambian las pertenencias.
ruspini.entrar = function (el) {
  const r = el.querySelector("input[type=range]");
  if (reducido) return;
  const o = { v: 0 };
  gsap.to(o, { v: 700, duration: 3.2, ease: "power1.inOut", delay: 0.6, onUpdate: () => { r.value = o.v; r.dispatchEvent(new Event("input")); } });
};

// ------------------------------------------------------------------ el algoritmo genético en acción
// Población de 10 individuos (vértices + 5 reglas). Pasos: aptitud, torneo, cruce, mutación, generaciones.
const AG = {
  pasos: 5,
  montar(el) {
    const svg = lienzo(el, { titulo: "", alto: 430 });
    let semilla = 11;
    const az = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
    const N = 10, y0 = 34, alto = 36;
    this.ind = Array.from({ length: N }, (_, i) => ({ reglas: Array.from({ length: 5 }, () => az() < 0.55), apt: 0.06 + az() * 0.09, i }));
    this.ind[0].reglas = [true, true, true, true, true]; // la solución voraz sembrada
    nodo("text", { x: 0, y: 18, "font-size": 14, class: "t-titulo" }, svg, "modelos");
    nodo("text", { x: 250, y: 18, "font-size": 14, class: "t-titulo" }, svg, "puntaje");
    this.aviso = nodo("text", { x: 0, y: y0 + N * alto + 14, "font-size": 12.5, style: "fill:var(--muted);font-style:italic" }, svg, "ejemplo ilustrativo; la curva de la derecha es real");
    const filas = nodo("g", {}, svg);
    this.filas = this.ind.map((d, i) => {
      const g = nodo("g", { class: "individuo", transform: `translate(0 ${y0 + i * alto})` }, filas);
      nodo("rect", { class: "marco-ind", x: -6, y: -4, width: 342, height: 30, rx: 6, fill: "none", stroke: "transparent", "stroke-width": 2.5 }, g);
      nodo("rect", { x: 0, y: 0, width: 60, height: 22, rx: 4, style: "fill:var(--ud-azur)" }, g);
      d.reglas.forEach((on, k) => nodo("rect", { class: "gen", x: 66 + k * 30, y: 0, width: 26, height: 22, rx: 4, style: `fill:${on ? "var(--ud-rojo)" : "#D6D1C7"}` }, g));
      const barra = nodo("rect", { class: "apt", x: 250, y: 5, width: 0, height: 12, rx: 3, style: "fill:var(--ud-oro)" }, g);
      const val = nodo("text", { x: 256, y: 16, "font-size": 12.5, class: "t-fuerte", opacity: 0 }, g, coma(d.apt, 3));
      if (i === 0) nodo("text", { x: -10, y: 16, "font-size": 11.5, "text-anchor": "end" }, g, "inicial");
      return { g, barra, val };
    });
    // Zona de operaciones a la derecha.
    const ops = nodo("g", { class: "ops", transform: "translate(380 0)" }, svg);
    this.ops = ops;
    this.etq = nodo("text", { x: 0, y: 18, "font-size": 14, class: "t-titulo" }, ops, "");
    const hijo = (y, nombre) => {
      const g = nodo("g", { transform: `translate(0 ${y})`, opacity: 0 }, ops);
      nodo("text", { x: 0, y: -8, "font-size": 13 }, g, nombre);
      nodo("rect", { class: "v", x: 0, y: 0, width: 72, height: 28, rx: 5, style: "fill:var(--ud-azur)" }, g);
      for (let k = 0; k < 5; k++) nodo("rect", { class: "gen", x: 78 + k * 34, y: 0, width: 30, height: 28, rx: 5, style: "fill:#D6D1C7" }, g);
      return g;
    };
    this.p1 = hijo(70, "padre 1");
    this.p2 = hijo(140, "padre 2");
    this.h = hijo(250, "hijo");
    // en el cruce los límites del hijo salen mezclados de los dos padres: mitad dorada sobre el recuadro azul
    this.hMezcla = nodo("rect", { x: 36, y: 0, width: 36, height: 28, rx: 5, style: "fill:#B49739", opacity: 0 }, this.h);
    this.flecha = nodo("path", { d: "M120 190 V228", stroke: "var(--ud-rojo)", "stroke-width": 3, fill: "none", opacity: 0, "marker-end": "" }, ops);
    this.nota = nodo("text", { x: 0, y: 320, "font-size": 14, opacity: 0 }, ops, "");
    // Curva real de convergencia (ventana 2025, semilla 11) para el último paso.
    const h = datos.convergencia["11"];
    const cx = escala(0, 139, 0, 250), cy = escala(0.06, 0.16, 410, 70);
    this.curva = nodo("g", { opacity: 0 }, ops);
    nodo("line", { class: "eje-linea", x1: 0, x2: 250, y1: 410, y2: 410 }, this.curva);
    nodo("path", { class: "serie-ag", d: camino(h.map(([g, m]) => [cx(g), cy(m)])), fill: "none", style: "stroke:var(--ud-rojo)", "stroke-width": 3 }, this.curva);
    nodo("path", { d: camino(h.map(([g, , md]) => [cx(g), cy(md)])), fill: "none", style: "stroke:var(--ud-azur)", "stroke-width": 2, opacity: 0.8 }, this.curva);
    nodo("text", { x: 0, y: 52, "font-size": 13 }, this.curva, `el mejor pasa de ${coma(h[0][1], 3)} a ${coma(h[h.length - 1][1], 3)} (curva real)`);
  },
  entrar(el, paso) { this.paso(el, paso); },
  paso(el, n) {
    const t = dur(0.6);
    const colorear = (g, reglas) => [...g.querySelectorAll(".gen")].forEach((r, k) => gsap.to(r, { fill: reglas[k] ? "#ED3237" : "#D6D1C7", duration: t }));
    // 1 · aptitud
    this.filas.forEach((f, i) => {
      gsap.to(f.barra, { attr: { width: n >= 1 ? this.ind[i].apt * 520 : 0 }, duration: t, delay: dur(n >= 1 ? i * 0.04 : 0) });
      gsap.to(f.val, { opacity: n >= 1 ? 1 : 0, x: n >= 1 ? this.ind[i].apt * 520 : 0, duration: t });
      f.g.querySelector(".marco-ind").setAttribute("stroke", "transparent");
      gsap.to(f.g, { opacity: 1, duration: t });
    });
    const torneo1 = [2, 5, 8], torneo2 = [1, 4, 9];
    const gana = (ids) => ids.reduce((a, b) => (this.ind[a].apt > this.ind[b].apt ? a : b));
    const g1 = gana(torneo1), g2 = gana(torneo2);
    // 2 · torneo
    if (n === 2) {
      this.filas.forEach((f, i) => {
        const en = torneo1.includes(i) || torneo2.includes(i);
        gsap.to(f.g, { opacity: en ? 1 : 0.3, duration: t });
        if (i === g1 || i === g2) f.g.querySelector(".marco-ind").setAttribute("stroke", "var(--ud-rojo)");
      });
    }
    const textos = ["", "1. Puntaje de cada uno", "2. Compiten de a 3", "3. Se mezclan dos padres", "4. Cambios al azar", "5. 140 generaciones"];
    this.etq.textContent = textos[n] || "";
    const mostrar = (g, v) => gsap.to(g, { opacity: v ? 1 : 0, duration: t });
    mostrar(this.p1, n >= 2 && n <= 4); mostrar(this.p2, n >= 2 && n <= 4);
    colorear(this.p1, this.ind[g1].reglas); colorear(this.p2, this.ind[g2].reglas);
    const mascara = [true, false, true, false, true];
    const hijoReglas = mascara.map((m, k) => (m ? this.ind[g1].reglas[k] : this.ind[g2].reglas[k]));
    mostrar(this.h, n >= 3 && n <= 4); mostrar(this.flecha, n >= 3 && n <= 4);
    const genesH = [...this.h.querySelectorAll(".gen")];
    if (n >= 3) {
      const reglasH = [...hijoReglas];
      if (n >= 4) reglasH[3] = !reglasH[3];
      genesH.forEach((r, k) => {
        gsap.to(r, { fill: reglasH[k] ? "#ED3237" : "#D6D1C7", stroke: n >= 4 && k === 3 ? "#1E1C1D" : mascara[k] ? "#1291C0" : "#B49739", strokeWidth: 3, duration: t });
      });
      gsap.to(this.h.querySelector(".v"), { fill: n >= 4 ? "#0B5C7A" : "#1291C0", duration: t });
    }
    this.nota.textContent = n === 3 ? "azul: padre 1, dorado: padre 2; límites mezclados" : n === 4 ? "la regla 4 cambió y los límites se movieron" : "";
    gsap.to(this.hMezcla, { opacity: n >= 3 ? 1 : 0, fill: n >= 4 ? "#7A6420" : "#B49739", duration: t });
    gsap.to(this.aviso, { opacity: n >= 5 ? 0 : 1, duration: t });
    mostrar(this.nota, n === 3 || n === 4);
    mostrar(this.curva, n >= 5);
    if (n >= 5) { const p = this.curva.querySelector(".serie-ag"); const L = p.getTotalLength(); gsap.fromTo(p, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: dur(1.6) }); }
  },
};

Object.assign(modulos, { trazos, escalera, AG });

// ------------------------------------------------------------------ red de reglas (diagrama interactivo)
// Variables → términos difusos (Ruspini) → reglas → puntaje. El grosor y el flujo de cada línea muestran cuánto pasa
// por ese camino con el commit actual. Los controles de la izquierda lo mueven en vivo; los pasos cargan ejemplos.
const redReglas = {
  pasos: 3,
  montar(el) {
    const fig = el.querySelector("figure.grafico");
    fig.innerHTML = "";
    const svg = nodo("svg", { viewBox: "0 0 900 560", role: "img" }, fig);
    const vars = M.variables;
    const yv = (i) => 80 + i * 125;
    const yt = (i, k) => yv(i) - 38 + k * 38;
    const yr = (j) => 60 + j * 105;
    const X = { v: 70, t: 300, r: 610, s: 850 };
    const CORTO = { lineas_add: "añadidas", lineas_del: "borradas", n_archivos: "archivos", n_subsistemas: "partes" };
    const capas = { lineas: nodo("g", {}, svg), nodos: nodo("g", {}, svg) };
    ["dato", "palabra", "regla", "riesgo"].forEach((t, i) => nodo("text", { x: [X.v, X.t, X.r, X.s][i], y: 18, "text-anchor": "middle", class: "t-titulo" }, svg, t));
    this.l = { vt: [], tr: [], rs: [] };
    const usados = new Set(M.reglas.flatMap((r) => r.ants.map(([v, t]) => `${v}|${t}`)));
    // Líneas variable → término
    vars.forEach((v, i) => TERM.forEach((t, k) => {
      const p = nodo("path", { class: "flujo", d: `M${X.v + 46} ${yv(i)} C ${X.v + 150} ${yv(i)}, ${X.t - 120} ${yt(i, k)}, ${X.t - 16} ${yt(i, k)}`, fill: "none" }, capas.lineas);
      this.l.vt.push({ p, v, t });
    }));
    // Líneas término → regla
    M.reglas.forEach((r, j) => r.ants.forEach(([v, t]) => {
      const i = vars.indexOf(v), k = TERM.indexOf(t);
      const p = nodo("path", { class: "flujo", d: `M${X.t + 16} ${yt(i, k)} C ${X.t + 130} ${yt(i, k)}, ${X.r - 190} ${yr(j)}, ${X.r - 104} ${yr(j)}`, fill: "none" }, capas.lineas);
      this.l.tr.push({ p, v, t, j });
    }));
    // Líneas regla → salida
    M.reglas.forEach((r, j) => {
      const p = nodo("path", { class: "flujo", d: `M${X.r + 104} ${yr(j)} C ${X.r + 150} ${yr(j)}, ${X.s - 100} 280, ${X.s - 46} 280`, fill: "none" }, capas.lineas);
      this.l.rs.push({ p, j });
    });
    // Nodos de variable
    this.nv = vars.map((v, i) => {
      const g = nodo("g", { transform: `translate(${X.v} ${yv(i)})` }, capas.nodos);
      nodo("rect", { x: -62, y: -26, width: 124, height: 52, rx: 12, style: "fill:#fff;stroke:var(--ud-azur)", "stroke-width": 2.5 }, g);
      nodo("text", { y: -5, "text-anchor": "middle", "font-size": 14 }, g, ETQ_VAR[v]);
      return nodo("text", { y: 15, "text-anchor": "middle", "font-size": 16, class: "t-fuerte", style: "font-family:var(--mono)" }, g, "");
    });
    // Nodos de término
    this.nt = {};
    vars.forEach((v, i) => TERM.forEach((t, k) => {
      const g = nodo("g", { transform: `translate(${X.t} ${yt(i, k)})`, opacity: usados.has(`${v}|${t}`) ? 1 : 0.45 }, capas.nodos);
      const c = nodo("circle", { r: 14, style: "fill:#fff;stroke:var(--ud-oro)", "stroke-width": 2.5 }, g);
      const rel = nodo("circle", { r: 0, style: "fill:var(--ud-oro)" }, g);
      nodo("text", { x: 22, y: 5, "font-size": 13 }, g, t);
      const val = nodo("text", { x: -22, y: 5, "text-anchor": "end", "font-size": 12.5, style: "font-family:var(--mono)" }, g, "");
      this.nt[`${v}|${t}`] = { c, rel, val };
    }));
    // Nodos de regla
    this.nr = M.reglas.map((r, j) => {
      const g = nodo("g", { transform: `translate(${X.r} ${yr(j)})` }, capas.nodos);
      nodo("rect", { x: -104, y: -34, width: 208, height: 68, rx: 10, style: "fill:#fff;stroke:var(--ud-rojo)", "stroke-width": 2.5 }, g);
      const barra = nodo("rect", { x: -104, y: 26, width: 0, height: 8, rx: 3, style: "fill:var(--ud-rojo)" }, g);
      nodo("text", { x: -92, y: -12, "font-size": 15, class: "t-fuerte", style: "font-family:var(--mono)" }, g, `R${j + 1}`);
      nodo("text", { x: 92, y: -12, "text-anchor": "end", "font-size": 13, style: "font-family:var(--mono)" }, g, `peso ${coma(r.peso, 2)}`);
      nodo("text", { x: -92, y: 10, "font-size": 13.5 }, g, "SI " + r.ants.map(([v, t]) => `${CORTO[v]} ${t}`).join(" Y "));
      const val = nodo("text", { x: 92, y: -12, opacity: 0, "text-anchor": "end", "font-size": 12.5, style: "font-family:var(--mono)" }, g, "");
      return { g, barra, val };
    });
    // Salida
    const gs = nodo("g", { transform: `translate(${X.s} 280)` }, capas.nodos);
    this.anillo = nodo("circle", { r: 50, style: "fill:#fff;stroke:var(--ud-rojo)", "stroke-width": 3 }, gs);
    this.relleno = nodo("circle", { r: 0, style: "fill:var(--ud-rojo)", opacity: 0.18 }, gs);
    this.sv = nodo("text", { y: 9, "text-anchor": "middle", "font-size": 26, class: "t-fuerte", style: "font-family:var(--titulo)" }, gs, "");
    nodo("text", { y: 76, "text-anchor": "middle", "font-size": 13 }, gs, "se combinan los aportes");

    // Controles
    const ctrl = el.querySelector(".controles-red");
    for (const v of vars) {
      const [lo, hi, log] = RANGO[v];
      ctrl.insertAdjacentHTML("beforeend", `<label class="control"><span>${ETQ_VAR[v]} <b data-val="${v}"></b></span><input type="range" id="red-${v}" data-var="${v}" min="${log ? 0 : lo}" max="${log ? 1000 : hi}" step="1" /></label>`);
    }
    this.valores = { ...PRESETS.typo };
    ctrl.addEventListener("input", (e) => { const v = e.target.dataset.var; if (!v) return; this.valores[v] = aValor(+e.target.value, RANGO[v]); this.pintar(el); });
    el.querySelector(".presets").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-preset]");
      if (b) this.cargar(el, b.dataset.preset);
    });
    this.cargar(el, "typo");
  },
  cargar(el, nombre) {
    Object.assign(this.valores, PRESETS[nombre]);
    for (const o of el.querySelectorAll(".presets button")) o.classList.toggle("activo", o.dataset.preset === nombre);
    for (const v of M.variables) el.querySelector(`#red-${v}`).value = aPos(this.valores[v], RANGO[v]);
    this.pintar(el);
  },
  pintar(el) {
    const res = evaluar(this.valores);
    const t = dur(0.45);
    const linea = (p, f, color) => {
      p.classList.toggle("activo", f > 0.02);
      gsap.to(p, { strokeWidth: 1.2 + f * 9, stroke: f > 0.02 ? color : "#D6D1C7", opacity: 0.25 + 0.75 * Math.min(1, f * 1.4), duration: t });
    };
    for (const v of M.variables) {
      el.querySelector(`[data-val="${v}"]`).textContent = this.valores[v].toLocaleString("de-DE");
    }
    this.nv.forEach((n, i) => (n.textContent = this.valores[M.variables[i]].toLocaleString("de-DE")));
    for (const { p, v, t: term } of this.l.vt) linea(p, res.mu[v][term], "#B49739");
    for (const [k, n] of Object.entries(this.nt)) {
      const [v, term] = k.split("|");
      const m = res.mu[v][term];
      gsap.to(n.rel, { attr: { r: 14 * Math.sqrt(m) }, duration: t });
      n.val.textContent = coma(m, 2);
    }
    for (const { p, v, t: term, j } of this.l.tr) linea(p, res.mu[v][term] * (res.reglas[j].act > 0.01 ? 1 : 0.35), "#ED3237");
    this.nr.forEach((n, j) => {
      gsap.to(n.barra, { attr: { width: 208 * res.reglas[j].act }, duration: t });
      n.val.textContent = `μ ${coma(res.reglas[j].act, 2)}`;
      gsap.to(n.g, { opacity: res.reglas[j].act > 0.01 ? 1 : 0.45, duration: t });
    });
    for (const { p, j } of this.l.rs) linea(p, res.reglas[j].aporte / 0.62, "#ED3237");
    gsap.to(this.relleno, { attr: { r: 50 * Math.sqrt(res.s) }, opacity: 0.15 + 0.5 * res.s, duration: t });
    this.sv.textContent = coma(res.s, 2);
  },
  // Paso 0 = typo, 1 = driver nuevo, 2 = tres subsistemas, 3 = limpieza: cada → muestra un ejemplo distinto.
  entrar(el, paso) { this.paso(el, paso); },
  paso(el, n) { this.cargar(el, ["typo", "nuevo", "amplio", "limpieza"][Math.min(n, 3)]); },
};
Object.assign(modulos, { redReglas });

// ------------------------------------------------------------------ linaje de los datos (embudo con cifras reales)
const linaje = {
  pasos: 5,
  montar(el) {
    const L = datos.linaje;
    const fig = el.querySelector("figure.grafico");
    fig.innerHTML = "";
    const svg = nodo("svg", { viewBox: "0 0 1240 500", role: "img" }, fig);
    const x0 = 390, ancho = 720, esc = (n) => (n / L.minados) * ancho;
    const miles = (n) => n.toLocaleString("de-DE");
    const filas = [
      { y: 40, txt: "todos los cambios desde 2014", sub: `copia completa del kernel, hasta el ${L.corte}`, n: L.minados },
      { y: 140, txt: "con 90 días para ver si fallaron", sub: `− ${miles(L.censurados)} muy recientes para saberlo`, n: L.observados, fuera: L.censurados },
      { y: 230, txt: "desde 2019", sub: `− ${miles(L.previos_2019)} de 2014–2018 (solo para la experiencia)`, n: L.desde_2019, fuera: L.previos_2019 },
      { y: 320, txt: "hasta julio de 2026", sub: `− ${miles(L.despues_julio_2026)} de agosto en adelante`, n: L.final, fuera: L.despues_julio_2026 },
    ];
    nodo("defs", {}, svg).innerHTML = '<pattern id="rayas-lin" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="#fff"/><line x1="0" y1="0" x2="0" y2="9" stroke="#98999A" stroke-width="4"/></pattern>';
    this.g = filas.map((f, i) => {
      const g = nodo("g", { opacity: i === 0 ? 1 : 0 }, svg);
      nodo("text", { x: 0, y: f.y + 20, "font-size": 19, class: "t-fuerte", style: "font-family:var(--mono)" }, g, f.txt);
      nodo("text", { x: 0, y: f.y + 44, "font-size": 15 }, g, f.sub);
      const b = nodo("rect", { class: "lin", x: x0, y: f.y, width: esc(f.n), height: 40, rx: 6, style: "fill:var(--ud-azur)", "data-w": esc(f.n) }, g);
      if (f.fuera) nodo("rect", { x: x0 + esc(f.n), y: f.y, width: Math.max(4, esc(f.fuera)), height: 40, fill: "url(#rayas-lin)", stroke: "#98999A" }, g);
      nodo("text", { x: x0 + 14, y: f.y + 27, "font-size": 19, class: "t-fuerte", style: "fill:#fff;font-family:var(--mono)" }, g, miles(f.n));
      return { g, b };
    });
    // Paso 1: la etiqueta sale de los Fixes: resueltos.
    const et = nodo("g", { opacity: 0 }, svg);
    nodo("rect", { x: x0, y: 88, width: 650, height: 34, rx: 17, style: "fill:var(--ud-rojo-suave);stroke:var(--ud-rojo)", "stroke-width": 1.5 }, et);
    nodo("text", { x: x0 + 18, y: 111, "font-size": 16, style: "fill:var(--ud-rojo-osc);font-family:var(--mono)" }, et,
      L.fixes ? `${miles(L.fixes)} avisos de corrección, ${miles(L.fixes_resueltas)} encontrados: la etiqueta` : "avisos de corrección encontrados: así sale la etiqueta");
    this.g.splice(1, 0, { g: et, b: null });
    // Paso 5: la partición en desarrollo y prueba.
    const fin = nodo("g", { opacity: 0 }, svg);
    const dev = datos.dataset.desarrollo, pru = datos.dataset.prueba;
    nodo("text", { x: 0, y: 430, "font-size": 19, class: "t-fuerte", style: "font-family:var(--mono)" }, fin, "separados por fecha");
    nodo("text", { x: 0, y: 454, "font-size": 15 }, fin, "22 datos por cambio, autores anonimizados");
    nodo("rect", { class: "lin", x: x0, y: 410, width: esc(dev), height: 40, rx: 6, style: "fill:var(--ud-azur)", "data-w": esc(dev) }, fin);
    nodo("rect", { class: "lin", x: x0 + esc(dev) + 4, y: 410, width: esc(pru), height: 40, rx: 6, style: "fill:var(--ud-rojo)", "data-w": esc(pru) }, fin);
    nodo("text", { x: x0 + 14, y: 437, "font-size": 17, class: "t-fuerte", style: "fill:#fff;font-family:var(--mono)" }, fin, `${miles(dev)} para aprender (2019 a 2025)`);
    nodo("text", { x: x0 + esc(dev) + esc(pru) + 14, y: 437, "font-size": 17, class: "t-fuerte", style: "fill:var(--ud-rojo-osc);font-family:var(--mono)" }, fin, `${miles(pru)} prueba 2026`);
    this.g.push({ g: fin, b: null });
  },
  entrar(el, paso) { this.paso(el, paso); },
  paso(el, n) {
    this.g.forEach(({ g }, i) => {
      const ver = i <= n;
      const antes = +g.getAttribute("opacity") > 0.5;
      gsap.to(g, { opacity: ver ? 1 : 0, duration: dur(0.4) });
      if (ver && !antes) for (const r of g.querySelectorAll("rect.lin")) gsap.fromTo(r, { attr: { width: 0 } }, { attr: { width: +r.dataset.w }, duration: dur(0.9), ease: "power3.out" });
    });
  },
};
Object.assign(modulos, { linaje });

// ------------------------------------------------------------------ fuzzificación paso a paso (commit de 420 líneas)
// 0 · el número crudo sobre la distribución de entrenamiento · 1 · su cuantil z (curva real) · 2 · z en los tres
// conjuntos difusos (vértices reales) · 3 · lo mismo para las otras variables · 4 · reglas y puntaje final.
const fuzzificacion = {
  pasos: 4,
  montar(el) {
    const fig = el.querySelector("figure.grafico");
    fig.innerHTML = "";
    const svg = nodo("svg", { viewBox: "0 0 1240 600", role: "img" }, fig);
    const EJ = PRESETS.nuevo, v0 = "lineas_add", valor = EJ[v0];
    const res = evaluar(EJ);
    const z = aZ(v0, valor);
    this.g = [];
    const capa = (op = 0) => { const g = nodo("g", { opacity: op }, svg); this.g.push(g); return g; };

    // Panel 1: distribución empírica (ECDF) de líneas añadidas, eje x logarítmico.
    const P1 = capa(1);
    const lx = (x) => 70 + (Math.log1p(x) / Math.log1p(3000)) * 440, ly = escala(0, 1, 330, 60);
    nodo("text", { x: 70, y: 30, class: "t-titulo" }, P1, "1. ¿Cuántos cambios tienen menos líneas?");
    for (const t of [0, 0.5, 1]) { nodo("line", { class: "rejilla", x1: 70, x2: 510, y1: ly(t), y2: ly(t) }, P1); nodo("text", { x: 60, y: ly(t) + 5, "text-anchor": "end", "font-size": 14 }, P1, coma(t, 1)); }
    nodo("line", { class: "eje-linea", x1: 70, x2: 510, y1: 330, y2: 330 }, P1);
    for (const x of [0, 10, 100, 1000]) nodo("text", { x: lx(x), y: 352, "text-anchor": "middle", "font-size": 14 }, P1, x.toLocaleString("de-DE"));
    nodo("text", { x: 290, y: 378, "text-anchor": "middle", "font-size": 14 }, P1, "líneas añadidas; la curva dice qué parte de los cambios tiene menos");
    const pts = M.cdf[v0].filter(([x]) => x <= 3000).map(([x, zz]) => [lx(x), ly(zz)]);
    nodo("path", { d: camino(pts), fill: "none", style: "stroke:var(--ud-azur)", "stroke-width": 4 }, P1);
    nodo("circle", { cx: lx(valor), cy: 330, r: 8, style: "fill:var(--ud-rojo)" }, P1);
    nodo("text", { x: lx(valor), y: 318, "text-anchor": "middle", "font-size": 16, class: "t-fuerte", style: "fill:var(--ud-rojo-osc)" }, P1, `${valor} líneas`);

    // Paso 1: subir a la curva y leer z.
    const P2 = capa();
    nodo("path", { class: "trazo-fz", d: `M${lx(valor)} 330 V${ly(z)} H70`, fill: "none", style: "stroke:var(--ud-rojo)", "stroke-width": 2.5, "stroke-dasharray": "7 6" }, P2);
    nodo("circle", { cx: lx(valor), cy: ly(z), r: 7, style: "fill:var(--ud-rojo)" }, P2);
    nodo("rect", { x: 78, y: ly(z) + 12, width: 372, height: 30, rx: 15, style: "fill:var(--ud-rojo-suave);stroke:var(--ud-rojo)" }, P2);
    nodo("text", { x: 92, y: ly(z) + 33, "font-size": 16, class: "t-fuerte", style: "fill:var(--ud-rojo-osc);font-family:var(--mono)" }, P2, `más grande que el ${Math.round(z * 100)} % de los cambios`);

    // Paso 2: z sobre los tres conjuntos difusos (vértices reales de la semilla 11).
    const P3 = capa();
    const [a, b, c] = M.vertices[v0];
    const rx = escala(0, 1, 640, 1200), ry = escala(0, 1, 330, 60);
    nodo("text", { x: 640, y: 30, class: "t-titulo" }, P3, "2. Ese porcentaje se lee como bajo, medio o alto");
    nodo("line", { class: "eje-linea", x1: 640, x2: 1200, y1: 330, y2: 330 }, P3);
    for (const t of [0, 0.5, 1]) nodo("text", { x: rx(t), y: 352, "text-anchor": "middle", "font-size": 14 }, P3, coma(t, 1));
    nodo("text", { x: 920, y: 378, "text-anchor": "middle", "font-size": 14 }, P3, "los límites de cada palabra los ajustó el algoritmo genético");
    const col = { bajo: "var(--ud-azur)", medio: "var(--ud-oro)", alto: "var(--ud-rojo)" };
    const m = mus(z, [a, b, c]);
    TERM.forEach((t) => {
      nodo("path", { d: camino(Array.from({ length: 201 }, (_, i) => [rx(i / 200), ry(mus(i / 200, [a, b, c])[t])])), fill: "none", style: `stroke:${col[t]}`, "stroke-width": 4 }, P3);
    });
    nodo("text", { x: rx(0.06), y: 52, "font-size": 16, class: "t-fuerte", style: `fill:${col.bajo}` }, P3, "bajo");
    nodo("text", { x: rx(b) - 20, y: 52, "font-size": 16, class: "t-fuerte", style: `fill:${col.medio}` }, P3, "medio");
    nodo("text", { x: rx(0.8), y: 52, "font-size": 16, class: "t-fuerte", style: `fill:${col.alto}` }, P3, "alto");
    nodo("path", { class: "trazo-fz", d: `M${rx(z)} 330 V60`, fill: "none", style: "stroke:var(--ud-sable)", "stroke-width": 2.5, "stroke-dasharray": "6 6" }, P3);
    TERM.forEach((t) => nodo("circle", { cx: rx(z), cy: ry(m[t]), r: 8, style: `fill:${col[t]};stroke:#fff`, "stroke-width": 2 }, P3));
    nodo("text", { x: rx(z) - 14, y: 300, "text-anchor": "end", "font-size": 15, class: "t-fuerte", style: "font-family:var(--mono)" }, P3, `alto ${coma(m.alto, 2)}, medio ${coma(m.medio, 2)}, bajo ${coma(m.bajo, 2)}`);
    nodo("path", { d: "M530 200 H620", style: "stroke:var(--ud-rojo)", "stroke-width": 3, fill: "none" }, P3);
    nodo("path", { d: "M616 192 l12 8 l-12 8 z", style: "fill:var(--ud-rojo)" }, P3);

    // Paso 3: las otras variables, ya convertidas.
    const P4 = capa();
    nodo("text", { x: 70, y: 430, class: "t-titulo" }, P4, "3. Lo mismo con cada dato del cambio");
    const usados = [["lineas_add", "alto"], ["n_archivos", "alto"], ["n_subsistemas", "medio"], ["lineas_del", "bajo"]];
    usados.forEach(([v, t], i) => {
      const x = 70 + i * 290;
      nodo("rect", { x, y: 446, width: 270, height: 52, rx: 10, style: "fill:#fff;stroke:var(--borde)" }, P4);
      nodo("text", { x: x + 14, y: 468, "font-size": 14 }, P4, `${ETQ_VAR[v]} = ${EJ[v]}`);
      nodo("text", { x: x + 14, y: 489, "font-size": 15, class: "t-fuerte", style: "font-family:var(--mono)" }, P4, `${t} = ${coma(res.mu[v][t], 2)}`);
      nodo("rect", { x: x + 160, y: 478, width: 96 * res.mu[v][t], height: 10, rx: 3, style: `fill:${col[t]}` }, P4);
    });

    // Paso 4: reglas (Y = producto, por el peso) y el puntaje (O probabilístico).
    const P5 = capa();
    nodo("text", { x: 70, y: 530, class: "t-titulo" }, P5, "4. Las reglas dan el riesgo");
    const partes = M.reglas.map((r, j) => ({ r, j, ...res.reglas[j] })).filter((x) => x.act > 0.01);
    const textos = partes.map(({ j, aporte }) => `la regla ${j + 1} aporta ${coma(aporte, 2)}`);
    textos.forEach((tx, i) => nodo("text", { x: 70 + i * 360, y: 558, "font-size": 15, style: "font-family:var(--mono)" }, P5, tx));
    nodo("text", { x: 70, y: 590, "font-size": 18, class: "t-fuerte", style: "fill:var(--ud-rojo-osc);font-family:var(--mono)" }, P5,
      `riesgo final: ${coma(res.s, 2)}, alto: revisar primero`);
  },
  entrar(el, paso) { this.paso(el, paso); },
  paso(el, n) {
    this.g.forEach((g, i) => {
      const ver = i <= n;
      const antes = +g.getAttribute("opacity") > 0.5;
      gsap.to(g, { opacity: ver ? 1 : 0, duration: dur(0.45) });
      if (ver && !antes) for (const p of g.querySelectorAll(".trazo-fz")) {
        const L = p.getTotalLength();
        gsap.fromTo(p, { strokeDasharray: `${L}`, strokeDashoffset: L }, { strokeDashoffset: 0, duration: dur(1), ease: "power2.inOut", onComplete: () => p.setAttribute("style", p.getAttribute("style").replace(/stroke-dash[^;]*;?/g, "")) });
      }
    });
  },
};
Object.assign(modulos, { fuzzificacion });
