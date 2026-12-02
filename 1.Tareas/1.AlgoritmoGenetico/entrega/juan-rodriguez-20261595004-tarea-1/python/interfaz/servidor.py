import asyncio
from pathlib import Path

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from interfaz.datos import crear_ag, describir_funciones, generaciones, malla

WEB = Path(__file__).parent / "web"

app = FastAPI(title="Algoritmo genético binario")
app.mount("/static", StaticFiles(directory=WEB), name="static")


@app.get("/")
def pagina():
    return FileResponse(WEB / "index.html")


@app.get("/api/funciones")
def funciones():
    return describir_funciones()


@app.get("/api/malla/{clave}")
def malla_de(clave: str):
    return malla(clave)


async def correr(sock: WebSocket, configuracion: dict, retardo: float):
    try:
        ag = crear_ag(configuracion)
    except (ValueError, TypeError) as e:
        await sock.send_json({"tipo": "error", "mensaje": str(e)})
        return
    for estado in generaciones(ag):
        await sock.send_json(estado)
        await asyncio.sleep(retardo)


@app.websocket("/ws")
async def ws(sock: WebSocket):
    await sock.accept()
    tarea = None
    try:
        while True:
            mensaje = await sock.receive_json()
            if tarea:
                tarea.cancel()
            if mensaje.get("accion") == "iniciar":
                retardo = max(0.0, float(mensaje.get("retardo", 0.05)))
                tarea = asyncio.create_task(correr(sock, mensaje["config"], retardo))
    except WebSocketDisconnect:
        if tarea:
            tarea.cancel()
