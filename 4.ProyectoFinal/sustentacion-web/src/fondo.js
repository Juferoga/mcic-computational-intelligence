// Fondo del lienzo: los commits reales del proyecto, mes a mes de 2019 a julio de 2026, muy tenues.
// Una columna por mes; cada punto son 100 commits observados de ese mes y los rojos son los riesgosos
// (datos.fondo_mensual, generado por exportar_datos.py desde la tabla publicada). Los puntos caen despacio,
// como el paso del tiempo. Interfaz que usa main.js:
//   const fondo = iniciarFondo(canvas, caja); fondo.camara({ x, y, z, r }); fondo.tema(oscuro);
//   fondo.tiempo({ progreso, restante, pasado } | null): aviso discreto del reloj, solo para quien presenta:
//   los puntos se oscurecen de abajo hacia arriba de la pantalla con el avance (un nivel que sube a los lados de
//   la tarjeta), los rojos se encienden en los
//   últimos 2 minutos y la caída se detiene si se pasa el tiempo.
// Se detiene con la pestaña oculta y queda quieto con prefers-reduced-motion.
import datos from "./datos.json";

const POR_PUNTO = 100;     // commits por punto
const CAIDA = 60;          // unidades del mundo por segundo

export function iniciarFondo(canvas, caja, { animado = true } = {}) {
  const cx = canvas.getContext("2d");
  const quieto = !animado || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const M = 1600;
  const X0 = caja.x0 - M, X1 = caja.x1 + M, Y0 = caja.y0 - M, Y1 = caja.y1 + M;
  const meses = datos.fondo_mensual;
  const ancho = (X1 - X0) / meses.length, alto = Y1 - Y0;

  // Puntos fijos por columna (generador determinista: el fondo es el mismo en cada carga).
  let semilla = 7;
  const az = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
  const columnas = meses.map(([mes, n, riesgosos], i) => {
    const total = Math.round(n / POR_PUNTO), rojos = Math.round(riesgosos / POR_PUNTO);
    const puntos = Array.from({ length: total }, (_, k) => ({
      dx: (0.15 + 0.7 * az()) * ancho, y: az() * alto, rojo: k < rojos, v: 0.6 + 0.8 * az(),
    }));
    return { mes, x: X0 + i * ancho, puntos, enero: mes.endsWith("-01") };
  });

  let cam = { x: (X0 + X1) / 2, y: (Y0 + Y1) / 2, z: 0.1, r: 0 }, oscuro = false, dpr = 1, t = 0, reloj = null;

  function tamano() {
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    pintar();
  }
  function matriz() {
    const th = (-cam.r * Math.PI) / 180, z = cam.z * dpr;
    const a = z * Math.cos(th), b = z * Math.sin(th), c = -b, d = a;
    const ox = (innerWidth / 2) * dpr, oy = (innerHeight / 2) * dpr;
    return [a, b, c, d, ox - (a * cam.x + c * cam.y), oy - (b * cam.x + d * cam.y)];
  }

  function pintar() {
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.clearRect(0, 0, canvas.width, canvas.height);
    if (reloj) {   // velo del nivel, en pantalla: sube desde abajo con el avance; rojizo en los últimos 2 minutos
      const H = canvas.height, y = H * (1 - reloj.progreso), borde = 80 * dpr;
      const k = Math.min(1, Math.max(0, 1 - reloj.restante / 120));
      const c = k > 0 ? `237,50,55,${(0.035 + 0.025 * k).toFixed(3)}` : oscuro ? "236,234,229,0.035" : "30,28,29,0.04";
      const g = cx.createLinearGradient(0, y - borde, 0, y + borde);
      g.addColorStop(0, `rgba(${c.replace(/,[^,]*$/, ",0")})`); g.addColorStop(0.5, `rgba(${c})`);
      cx.fillStyle = g; cx.fillRect(0, y - borde, canvas.width, H - y + borde);
    }
    cx.setTransform(...matriz());
    const px = 1 / (cam.z * dpr);                        // un píxel de pantalla en unidades del mundo
    const tinta = oscuro ? "rgba(236,234,229," : "rgba(30,28,29,";
    // Solo lo que se ve (la cámara no rota en esta presentación; margen por si acaso).
    const mx = (innerWidth / 2) / cam.z + 200, my = (innerHeight / 2) / cam.z + 200;
    const vx0 = cam.x - mx, vx1 = cam.x + mx, vy0 = cam.y - my, vy1 = cam.y + my;

    // Aviso del reloj: k = cuánto se encienden los rojos (0 a 1 en los últimos 120 s).
    const k = reloj ? Math.min(1, Math.max(0, 1 - reloj.restante / 120)) : 0;
    const lado = Math.max(3 * px, 6), ladoRojo = lado * (1.6 + 0.4 * k);
    const base = oscuro ? 0.13 : 0.11, extra = oscuro ? 0.12 : 0.11;   // bajo el nivel, los puntos más oscuros
    // nivel en unidades del mundo: sube desde el borde inferior de la pantalla hasta el superior
    const nivel = reloj ? cam.y + (innerHeight / 2 / cam.z) * (1 - 2 * reloj.progreso) : Infinity;
    const gris = tinta + base + ")", grisNivel = tinta + (base + extra) + ")";
    const rojo = oscuro ? `rgba(255,110,114,${0.42 + 0.3 * k})` : `rgba(237,50,55,${0.38 + 0.32 * k})`;
    const caida = quieto ? 0 : t * CAIDA;

    cx.lineWidth = Math.max(1.5, px);
    cx.font = `500 ${12 * px}px "IBM Plex Mono", monospace`;
    for (const col of columnas) {
      if (col.x + ancho < vx0 || col.x > vx1) continue;
      if (col.enero) {   // cada año: una línea muy tenue y el año pequeño
        cx.strokeStyle = tinta + "0.05)";
        cx.beginPath(); cx.moveTo(col.x, Y0); cx.lineTo(col.x, Y1); cx.stroke();
        cx.fillStyle = tinta + "0.25)";
        for (let y = Y0 + 400; y < Y1; y += 2000) if (y > vy0 && y < vy1) cx.fillText(col.mes.slice(0, 4), col.x + 8 * px, y);
      }
      for (const bajo of [false, true]) {
        cx.fillStyle = bajo ? grisNivel : gris;
        for (const p of col.puntos) {
          if (p.rojo) continue;
          const y = Y0 + ((p.y + caida * p.v) % alto);
          if (y < vy0 || y > vy1 || (y > nivel) !== bajo) continue;
          cx.fillRect(col.x + p.dx, y, lado, lado);
        }
      }
      cx.fillStyle = rojo;
      for (const p of col.puntos) {
        if (!p.rojo) continue;
        const y = Y0 + ((p.y + caida * p.v) % alto);
        if (y < vy0 || y > vy1) continue;
        cx.fillRect(col.x + p.dx, y, ladoRojo, ladoRojo);
      }
    }
  }

  let ultimo = 0, oculto = false;
  function bucle(ahora) {
    if (!oculto) {
      if (ahora - ultimo > 33) { if (!reloj?.pasado) t += Math.min(0.1, (ahora - ultimo) / 1000); ultimo = ahora; pintar(); }
      requestAnimationFrame(bucle);
    }
  }
  document.addEventListener("visibilitychange", () => {
    oculto = document.hidden;
    if (!oculto && !quieto) { ultimo = performance.now(); requestAnimationFrame(bucle); }
  });
  addEventListener("resize", tamano);
  document.fonts?.ready.then(pintar);
  tamano();
  if (!quieto) requestAnimationFrame((a) => { ultimo = a; requestAnimationFrame(bucle); });

  return {
    camara(c) { cam = { ...c }; if (quieto) pintar(); },
    tema(o) { oscuro = o; pintar(); },
    tiempo(r) { reloj = r; if (quieto) pintar(); },
  };
}
