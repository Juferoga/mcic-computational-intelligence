"""Experimentos del informe: E1 (selección), E2 (cruce) y E3 (mutación), 10 semillas cada uno.

    uv run python experimentos.py

Escribe en ../informe/ el valor final de cada corrida (corridas.csv), la curva
promedio de cada configuración (curvas_promedio.csv) y su figura (convergencia_promedio.png).
"""
import csv
from pathlib import Path

import numpy as np

from ga.motor import AG, Config

SALIDA = Path(__file__).resolve().parent.parent / "informe"
SEMILLAS = range(10)
COMUNES = dict(poblacion=50, bits=16, generaciones=100, pc=0.9, pm=0.01, elitismo=1, k_torneo=3, s_ranking=1.5)

EXPERIMENTOS = [
    ("1", "E1. Selección en Rastrigin (10 variables)", dict(funcion="rastrigin", n_variables=10, cruce="un_punto", mutacion="bit_flip"),
     "seleccion", {"ruleta": "Ruleta", "torneo": "Torneo", "ranking": "Ranking lineal"}),
    ("2", "E2. Cruce en Himmelblau", dict(funcion="himmelblau", seleccion="torneo", mutacion="bit_flip"),
     "cruce", {"un_punto": "Un punto", "dos_puntos": "Dos puntos", "uniforme": "Uniforme"}),
    ("3", "E3. Mutación en Peaks", dict(funcion="peaks", seleccion="torneo", cruce="un_punto"),
     "mutacion", {"bit_flip": "Bit-flip", "un_bit": "Un bit", "inversion": "Inversión"}),
]


def correr_todo():
    finales, curvas = [], {}
    for numero, _, fijos, variable, operadores in EXPERIMENTOS:
        for operador in operadores:
            historiales = []
            for semilla in SEMILLAS:
                resultado = AG(Config(**COMUNES, **fijos, **{variable: operador}, semilla=semilla)).ejecutar()
                historiales.append(resultado.historial["mejor"])
                finales.append([numero, fijos["funcion"], operador, semilla, resultado.generaciones, resultado.historial["mejor"][-1]])
            curvas[(numero, operador)] = np.array(historiales)
    return finales, curvas


def guardar_csv(finales, curvas):
    with open(SALIDA / "corridas.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["experimento", "funcion", "operador", "semilla", "generacion", "mejor_final"])
        w.writerows(finales)
    with open(SALIDA / "curvas_promedio.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["experimento", "operador", "generacion", "mejor_promedio", "mejor_de"])
        for (numero, operador), h in curvas.items():
            for g, (m, s) in enumerate(zip(h.mean(axis=0), h.std(axis=0, ddof=1))):
                w.writerow([numero, operador, g, m, s])


def graficar(curvas):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    colores = ["#E95420", "#77216F", "#3584E4"]
    fig, ejes = plt.subplots(3, 1, figsize=(3.5, 5.6), sharex=True)
    for eje, (numero, titulo, fijos, _, operadores) in zip(ejes, EXPERIMENTOS):
        for color, (operador, nombre) in zip(colores, operadores.items()):
            h = curvas[(numero, operador)]
            media = h.mean(axis=0)
            g = np.arange(len(media))
            eje.plot(g, media, color=color, lw=1.4, label=nombre)
            eje.fill_between(g, h.min(axis=0), h.max(axis=0), color=color, alpha=0.12, lw=0)
        if fijos["funcion"] == "himmelblau":
            eje.set_yscale("log")
        if fijos["funcion"] == "peaks":
            eje.set_ylim(7.0, 8.3)
            eje.axhline(8.1062, color="#2D2D2D", lw=0.8, ls="--")
        eje.set_title(titulo, fontsize=8)
        eje.set_ylabel("mejor f", fontsize=7)
        eje.tick_params(labelsize=7)
        eje.grid(alpha=0.25)
        eje.legend(fontsize=6.5, frameon=False)
    ejes[-1].set_xlabel("Generación", fontsize=7)
    fig.tight_layout()
    fig.savefig(SALIDA / "convergencia_promedio.png", dpi=300)


if __name__ == "__main__":
    finales, curvas = correr_todo()
    guardar_csv(finales, curvas)
    graficar(curvas)
    print(f"{len(finales)} corridas guardadas en {SALIDA}")
