// Fondo del lienzo: el árbol genealógico de las distribuciones Linux, de 1991 a 2026, muy tenue.
// El kernel es el tronco (rojo); cada familia (Debian, Red Hat, Slackware/SUSE, Arch, Gentoo, independientes) sale de
// él y se ramifica por año. Por las ramas viajan puntos despacio, como versiones. Interfaz que usa main.js:
//   const fondo = iniciarFondo(canvas, caja); fondo.camara({ x, y, z, r }); fondo.tema(oscuro);
// Se detiene con la pestaña oculta y queda quieto con prefers-reduced-motion.

// [nombre, año de inicio, padre, año de fin (opcional)]. Fechas aproximadas del primer lanzamiento público.
const DISTROS = [
  ["Linux kernel", 1991, null],
  ["Slackware", 1993, "Linux kernel"],
  ["SUSE", 1994, "Slackware"],
  ["openSUSE", 2005, "SUSE"],
  ["Debian", 1993, "Linux kernel"],
  ["Knoppix", 2000, "Debian"],
  ["Ubuntu", 2004, "Debian"],
  ["Linux Mint", 2006, "Ubuntu"],
  ["elementary OS", 2011, "Ubuntu"],
  ["Pop!_OS", 2017, "Ubuntu"],
  ["Tails", 2009, "Debian"],
  ["Raspberry Pi OS", 2012, "Debian"],
  ["Kali Linux", 2013, "Debian"],
  ["MX Linux", 2014, "Debian"],
  ["Devuan", 2016, "Debian"],
  ["Red Hat Linux", 1994, "Linux kernel", 2004],
  ["Mandrake", 1998, "Red Hat Linux", 2011],
  ["Mageia", 2011, "Mandrake"],
  ["RHEL", 2002, "Red Hat Linux"],
  ["Fedora", 2003, "Red Hat Linux"],
  ["CentOS", 2004, "RHEL", 2021],
  ["Rocky Linux", 2021, "RHEL"],
  ["AlmaLinux", 2021, "RHEL"],
  ["Gentoo", 2002, "Linux kernel"],
  ["ChromeOS", 2011, "Gentoo"],
  ["Arch Linux", 2002, "Linux kernel"],
  ["Manjaro", 2011, "Arch Linux"],
  ["EndeavourOS", 2019, "Arch Linux"],
  ["SteamOS 3", 2022, "Arch Linux"],
  ["NixOS", 2003, "Linux kernel"],
  ["Alpine", 2005, "Linux kernel"],
  ["Android", 2008, "Linux kernel"],
  ["Void", 2008, "Linux kernel"],
];
const A0 = 1990, A1 = 2027;
const VELOCIDAD = 0.35; // años por segundo de los puntos que viajan

export function iniciarFondo(canvas, caja, { animado = true } = {}) {
  const cx = canvas.getContext("2d");
  const quieto = !animado || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const M = 1600;
  const X0 = caja.x0 - M, X1 = caja.x1 + M, Y0 = caja.y0 - M, Y1 = caja.y1 + M;
  const xa = (a) => X0 + ((a - A0) / (A1 - A0)) * (X1 - X0);

  // Un carril por distribución, en orden de recorrido del árbol (los hijos debajo de su padre).
  const hijos = new Map();
  for (const d of DISTROS) if (d[2]) (hijos.get(d[2]) || hijos.set(d[2], []).get(d[2])).push(d);
  const orden = [];
  (function visitar(n) { orden.push(n); for (const h of hijos.get(n[0]) || []) visitar(h); })(DISTROS[0]);
  const carril = (Y1 - Y0) / (orden.length + 1);
  const nodos = new Map(orden.map((d, i) => [d[0], { nombre: d[0], ini: d[1], fin: d[3] || 2026.9, padre: d[2], y: Y0 + (i + 1) * carril, kernel: !d[2] }]));
  const nombres = [...nodos.values()];

  let cam = { x: (X0 + X1) / 2, y: (Y0 + Y1) / 2, z: 0.1, r: 0 }, oscuro = false, dpr = 1, t = 0;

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
    cx.setTransform(...matriz());
    const px = 1 / (cam.z * dpr);
    const tinta = oscuro ? "rgba(236,234,229," : "rgba(30,28,29,";

    // Años: líneas verticales muy tenues cada 5 años.
    cx.lineWidth = Math.max(2, px);
    cx.strokeStyle = tinta + "0.05)";
    cx.fillStyle = tinta + "0.22)";
    cx.font = `500 ${Math.max(90, 14 * px)}px "IBM Plex Mono", monospace`;
    for (let a = 1995; a <= 2025; a += 5) {
      const x = xa(a);
      cx.beginPath(); cx.moveTo(x, Y0); cx.lineTo(x, Y1); cx.stroke();
      cx.fillText(String(a), x + 30, Y0 + 220);
    }

    // Ramas: del padre baja una curva hasta el carril del hijo y sigue hasta su fin.
    for (const n of nombres) {
      const x0 = xa(n.ini), x1 = xa(n.fin);
      cx.lineWidth = n.kernel ? Math.max(10, 3 * px) : Math.max(5, 1.6 * px);
      cx.strokeStyle = n.kernel ? (oscuro ? "rgba(237,50,55,0.55)" : "rgba(237,50,55,0.45)") : tinta + (oscuro ? "0.16)" : "0.14)");
      cx.beginPath();
      if (n.padre) {
        const p = nodos.get(n.padre);
        const xp = Math.max(xa(p.ini), x0 - 900);
        cx.moveTo(xp, p.y);
        cx.bezierCurveTo(xp + 500, p.y, x0 - 400, n.y, x0, n.y);
      } else cx.moveTo(x0, n.y);
      cx.lineTo(x1, n.y);
      cx.stroke();
      if (n.fin < 2026) { cx.beginPath(); cx.moveTo(x1, n.y - 40); cx.lineTo(x1, n.y + 40); cx.stroke(); }
    }

    // Nodo y nombre al inicio de cada rama.
    const r = Math.max(22, 4 * px);
    cx.font = `500 ${Math.max(110, 16 * px)}px "IBM Plex Mono", monospace`;
    for (const n of nombres) {
      const x0 = xa(n.ini);
      cx.beginPath(); cx.arc(x0, n.y, n.kernel ? r * 1.6 : r, 0, Math.PI * 2);
      cx.fillStyle = n.kernel ? "rgba(237,50,55,0.6)" : (oscuro ? "#121315" : "#EAE7E0");
      cx.fill();
      cx.lineWidth = Math.max(5, 1.5 * px);
      cx.strokeStyle = n.kernel ? "rgba(237,50,55,0.6)" : tinta + "0.28)";
      cx.stroke();
      cx.fillStyle = n.kernel ? (oscuro ? "rgba(255,138,141,0.75)" : "rgba(180,35,42,0.6)") : tinta + (oscuro ? "0.34)" : "0.3)");
      cx.fillText(`${n.nombre} · ${n.ini}`, x0 + r * 2, n.y - r * 1.6);
    }

    // Versiones que viajan por las ramas vivas.
    for (const [i, n] of nombres.entries()) {
      const largo = n.fin - n.ini;
      const a = n.ini + ((t * VELOCIDAD + i * 1.7) % largo);
      cx.beginPath(); cx.arc(xa(a), n.y, r * 0.7, 0, Math.PI * 2);
      cx.fillStyle = n.kernel ? "rgba(237,50,55,0.7)" : (oscuro ? "rgba(124,200,234,0.45)" : "rgba(18,145,192,0.4)");
      cx.fill();
    }
  }

  let ultimo = 0, oculto = false;
  function bucle(ahora) {
    if (!oculto) {
      if (ahora - ultimo > 33) { t += Math.min(0.1, (ahora - ultimo) / 1000); ultimo = ahora; pintar(); }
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
  };
}
