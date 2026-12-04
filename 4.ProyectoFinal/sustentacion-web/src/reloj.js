// Reloj de la charla: una píldora en la barra superior con el tiempo que queda. Se muestra u oculta con B, punto
// o clic en el escudo; R lo reinicia, sigue contando aunque esté oculto, y arranca solo al salir de la portada.
// P o clic en el punto de la píldora: iniciar o pausar. Clic en el resto de la píldora: panel con los minutos (se recuerdan), pausar y reiniciar.
// Cada segundo avisa al fondo con avisar({ progreso, restante, pasado }) para que lo note solo el presentador.

const leer = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } };
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const mmss = (s) => { const a = Math.abs(Math.round(s)); return `${s < 0 ? "+" : ""}${Math.floor(a / 60)}:${String(a % 60).padStart(2, "0")}`; };

export function iniciarReloj({ avisar }) {
  let minutos = +leer("reloj-minutos", 12) || 12;
  let visible = leer("reloj-visible", "0") === "1";
  let acumulado = 0, desde = null, arrancado = false;   // ms corridos; desde = inicio del tramo en curso

  const caja = document.createElement("div");
  caja.className = "reloj-hud";
  caja.innerHTML = `
    <button type="button" class="reloj-pildora" title="Reloj: B o punto lo muestran, P inicia o pausa, R reinicia. Clic para configurar"><span class="reloj-punto"></span><b>--:--</b></button>
    <div class="reloj-panel" hidden>
      <label>Minutos de la charla <input type="number" min="1" max="120" step="1"></label>
      <div class="reloj-botones"><button type="button" data-r="pausa">Iniciar</button><button type="button" data-r="cero">Reiniciar</button></div>
      <p>El fondo también lo sabe: se oscurece de abajo hacia arriba a los lados de la tarjeta, como un nivel que sube, los puntos rojos se encienden en los últimos 2 minutos y todo se detiene si te pasas.</p>
    </div>`;
  document.querySelector("#hud-top .hud-acciones").prepend(caja);
  const pildora = caja.querySelector(".reloj-pildora"), cifra = pildora.querySelector("b");
  const panel = caja.querySelector(".reloj-panel"), entrada = panel.querySelector("input");
  const bPausa = panel.querySelector('[data-r="pausa"]');
  entrada.value = minutos;

  const corrido = () => acumulado + (desde ? performance.now() - desde : 0);
  function pintar() {
    const total = minutos * 60, s = corrido() / 1000, restante = total - s;
    cifra.textContent = mmss(restante);
    caja.classList.toggle("oculto", !visible);
    caja.classList.toggle("corriendo", !!desde);
    caja.classList.toggle("ultimos", restante <= 120 && restante > 0);
    caja.classList.toggle("pasado", restante <= 0);
    bPausa.textContent = desde ? "Pausar" : arrancado ? "Seguir" : "Iniciar";
    avisar(arrancado ? { progreso: Math.min(1, s / total), restante, pasado: restante <= 0 } : null);
  }
  function correr() { if (!desde) { desde = performance.now(); arrancado = true; } pintar(); }
  function pausar() { if (desde) { acumulado = corrido(); desde = null; } pintar(); }
  function cero() { acumulado = 0; desde = null; arrancado = false; pintar(); }

  pildora.querySelector(".reloj-punto").addEventListener("click", (e) => { e.stopPropagation(); desde ? pausar() : correr(); });   // el punto: play o pausa
  pildora.addEventListener("click", () => { panel.hidden = !panel.hidden; if (!panel.hidden) entrada.focus(); });
  entrada.addEventListener("change", () => { minutos = Math.max(1, Math.min(120, +entrada.value || 12)); entrada.value = minutos; guardar("reloj-minutos", minutos); pintar(); });
  entrada.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === "Escape") { entrada.blur(); panel.hidden = true; } });
  bPausa.addEventListener("click", () => (desde ? pausar() : correr()));
  panel.querySelector('[data-r="cero"]').addEventListener("click", cero);
  document.addEventListener("click", (e) => { if (!caja.contains(e.target)) panel.hidden = true; });
  setInterval(pintar, 1000);
  pintar();

  return {
    alternar() { visible = !visible; guardar("reloj-visible", visible ? "1" : "0"); if (!visible) panel.hidden = true; pintar(); },
    reiniciar: cero,
    playPausa() { desde ? pausar() : correr(); },
    marco(i) { if (i > 0 && !arrancado) correr(); },    // arranca solo al salir de la portada
  };
}
