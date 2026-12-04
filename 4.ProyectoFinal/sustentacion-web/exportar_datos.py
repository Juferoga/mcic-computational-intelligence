"""Genera src/datos.json con las cifras reales del proyecto para la presentación web.

Uso (desde 4.ProyectoFinal/): .venv/bin/python sustentacion-web/exportar_datos.py
"""
import json
import sys
from pathlib import Path

import joblib
import numpy as np

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ / "src"))
R = RAIZ / "resultados"


def leer(ruta):
    return json.loads((R / ruta).read_text())


def r(x, n=4):
    return round(float(x), n)


def submuestrear(xs, ys, n=70):
    idx = np.unique(np.linspace(0, len(xs) - 1, n).round().astype(int))
    return [[r(xs[i]), r(ys[i])] for i in idx]


final = leer("final/resultados_prueba.json")
d1d7 = leer("e2/d1_d7.json")
quintiles = leer("e2/prevalencia_por_quintil.json")
sens = leer("e4/sensibilidad.json")
semillas = leer("e4/semillas.json")
it2 = leer("iteracion2/factorial.json")

MODELOS = ["mayoritaria", "logistica", "gboosting", "difuso_sin_evolucion", "difuso_evolutivo"]

datos = {
    "dataset": {
        "commits": d1d7["D1_tamano"]["commits_2019_2026"],
        "desarrollo": d1d7["D1_tamano"]["desarrollo_2019_2025"],
        "prueba": d1d7["D1_tamano"]["prueba_2026"],
        "censurados": d1d7["D3_calidad"]["censurados_excluidos"],
        "autores": 18127,
        "subsistemas": 748,
        "variables": 22,
        "positivos_desarrollo": 23735,
    },
    "prevalencia_anio": {k: r(v) for k, v in d1d7["D2_objetivo"]["prevalencia_por_anio"].items()},
    "quintiles": {k: [r(x) for x in v] for k, v in quintiles.items() if k in ("lineas_add", "n_archivos", "lineas_del")},
    "deriva": {},
    "prueba": {
        "n": final["prueba"]["n"],
        "prevalencia": r(final["prueba"]["prevalencia"]),
        "huella": final["prueba"]["sha256"][:16],
    },
    "modelos": {
        m: {
            "val": r(final["caida"][m]["auc_pr_val"]),
            "test": r(final["modelos"][m]["auc_pr_media"]),
            "caida": r(final["caida"][m]["caida_relativa"]),
            "ic": [r(x, 3) for x in final["modelos"][m]["ic95_auc_pr"]],
        }
        for m in MODELOS
    },
    "criterio": final["criterio_exito"],
    "friedman": final["friedman"],
    "mcnemar": final["mcnemar_vs_difuso_evolutivo"],
    "por_mes": {m: {k: r(v) for k, v in s.items()} for m, s in final["por_mes"].items()},
    "assisted": {
        m: {"con": r(v["con"]["auc_pr"]), "sin": r(v["sin"]["auc_pr"])}
        for m, v in final["assisted_by"].items()
    },
    "assisted_n": final["assisted_by"]["difuso_evolutivo"]["con"]["n"],
    "errores_quintil": {
        q: {"prev": r(v["prevalencia"]), "sens": r(v["sensibilidad"])}
        for q, v in sorted(final["errores_difuso"]["quintil_tamano"].items())
    },
    "reglas": final["reglas"],
    "curva_pr": {m: submuestrear(v["recall"], v["precision"]) for m, v in final["curva_pr"].items()},
}

for linea in (R / "e2/deriva_covariables_por_anio.csv").read_text().splitlines()[1:]:
    anio, *vals = linea.split(",")
    datos["deriva"][anio] = {"reviewed": r(vals[2], 3), "es_fix": r(vals[3], 3)}

# Sensibilidad: AUC-PR medio por (reglas, mutación) en las tres ventanas.
rejilla = {}
for fila in sens:
    c = fila["config"]
    rejilla.setdefault((c["n_reglas"], c["prob_mutacion"]), []).append(fila["auc_pr"])
datos["sensibilidad"] = [[k[0], k[1], r(np.mean(v))] for k, v in sorted(rejilla.items())]

# Convergencia: historia del AG en la ventana 2025 para las 5 semillas (mejor y mediana).
datos["convergencia"] = {
    str(f["semilla"]): [[h[0], r(h[1]), r(h[2])] for h in f["historia"]]
    for f in semillas
    if f["ventana"] == "2025" and f.get("evolutivo", True)
}

# Iteración 2: razón AUC-PR difuso / gradient boosting en validación por candidato (semilla 11).
datos["iteracion2"] = {
    "candidatos": {k: r(v["razon"], 3) for k, v in it2["resumen"].items()},
    "umbral": r(leer("iteracion2/decision.json")["razon_iteracion_1"], 3),
}

# Escalera: qué cambios llevaron a la mejor configuración (validación, AUC-PR medio en 2023–2025).
busq = leer("e4/busqueda.json")
var = leer("e4/variante.json")
chica = {"generaciones": 60, "lambda_complejidad": 0.0005, "n_reglas": 5, "poblacion": 40, "prob_cruce": 0.9, "prob_mutacion": 0.05}
sens5 = [f["auc_pr"] for f in sens if f["config"]["n_reglas"] == 5 and f["config"]["prob_mutacion"] == 0.05]
datos["escalera"] = [
    ["sin evolución", r(np.mean([f["auc_pr"] for f in var]))],
    ["peor AG", r(min(v[0] for v in busq["medias"].values()))],
    ["mutación 0,05", r(busq["medias"][json.dumps(chica, sort_keys=True)][0])],
    ["+ población y generaciones", r(np.mean(sens5))],
    ["mejor búsqueda", r(max(v[0] for v in busq["medias"].values()))],
    ["5 semillas", r(np.mean([np.mean([f["auc_pr"] for f in semillas if f["semilla"] == s_ and f.get("evolutivo", True)]) for s_ in {f["semilla"] for f in semillas}]))],
]
datos["escalera_gb"] = datos["modelos"]["gboosting"]["val"]

# Modelo real de la semilla de referencia, para el simulador: vértices, reglas y la transformación por cuantiles.
cache = joblib.load(R / "final/cache_ajustes.joblib")
modelo = cache[("difuso_evolutivo", 11)][0]
usadas = sorted({v for ants, _ in modelo.reglas_ for v, _ in ants})
transformacion = {}
for v in usadas:
    x = np.unique(modelo.qt_.quantiles_[:, v])
    z = modelo._z_columna(v, x)
    transformacion[modelo.variables[v]] = [[r(a, 2), r(b)] for a, b in zip(x, z)]
datos["modelo"] = {
    "variables": [modelo.variables[v] for v in usadas],
    "vertices": {modelo.variables[v]: [r(x) for x in modelo.vert_[v]] for v in usadas},
    "reglas": [
        {"ants": [[modelo.variables[v], ["bajo", "medio", "alto"][t]] for v, t in ants], "peso": r(w)}
        for ants, w in sorted(modelo.reglas_, key=lambda a: -a[1])
    ],
    "cdf": transformacion,
}

# Linaje de los datos: del repositorio a la tabla final.
fact = leer("linaje.json")
por_anio = fact["por_anio"]
obs_2019 = sum(v["n"] for a, v in por_anio.items() if a >= "2019")
lin = {
    "minados": fact["n_commits_total"],
    "censurados": fact["n_censurados"],
    "observados": fact["n_observados_90d"],
    "previos_2019": sum(v["n"] for a, v in por_anio.items() if a < "2019"),
    "desde_2019": obs_2019,
    "despues_julio_2026": obs_2019 - d1d7["D1_tamano"]["commits_2019_2026"],
    "final": d1d7["D1_tamano"]["commits_2019_2026"],
    "corte": fact["corte_repositorio"][:10],
}
registro = Path.home() / "datos-kernel/minar.log"   # bitácora de la minería (fuera del repositorio)
if registro.exists():
    import re
    m = re.search(r"Fixes: ([\d,]+) referencias, ([\d,]+) resueltas", registro.read_text())
    if m:
        lin["fixes"], lin["fixes_resueltas"] = (int(g.replace(",", "")) for g in m.groups())
datos["linaje"] = lin

# Cómo ve cada modelo el commit de ejemplo (420 líneas añadidas, 0 borradas, 6 archivos, 1 subsistema).
sys.path.insert(0, str(RAIZ / "src"))
import comun
ej = {"lineas_add": 420, "lineas_del": 0, "n_archivos": 6, "n_subsistemas": 1}
lr = cache[("logistica", 11)][0]
esc, coef = lr.steps[1][1], lr.steps[2][1].coef_[0]
datos["transformacion"] = {}
for v, val in ej.items():
    i = comun.VARIABLES.index(v)
    xl = float(np.log1p(val))
    datos["transformacion"][v] = {
        "crudo": val,
        "log": r(xl, 2),
        "z": r((xl - esc.mean_[i]) / esc.scale_[i], 2),
        "coef": r(coef[i], 3),
        "cuantil": r(modelo._z_columna(modelo.variables.index(v), [val])[0], 3),
    }

destino = Path(__file__).parent / "src/datos.json"
# Fondo de la presentación: commits observados y riesgosos por mes, 2019 a julio de 2026 (la tabla publicada).
import pandas as pd
tabla = pd.read_parquet(RAIZ / "cuadernos/datos/juan-rodriguez-20261595004-kernel-commits-2019-2026.parquet",
                        columns=["fecha", "riesgoso", "censurado"])
tabla = tabla[~tabla["censurado"] & (tabla["fecha"] < pd.Timestamp("2026-08-01", tz="UTC"))]
mensual = tabla.groupby(tabla["fecha"].dt.strftime("%Y-%m"))["riesgoso"].agg(["size", "sum"])
datos["fondo_mensual"] = [[m, int(n), int(k)] for m, (n, k) in mensual.iterrows()]

destino.write_text(json.dumps(datos, ensure_ascii=False, separators=(",", ":")))
print(destino, destino.stat().st_size, "bytes")
