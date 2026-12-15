"""Fase 2B: primer uso, perfil, migración, respaldos, unidades, historial y modo sin conexión. Requiere `npm run build`.

Sale con código 1 si alguna verificación falla. Uso: python scripts/e2e/profile.py
Variables opcionales: DIST (carpeta compilada), OUT (prefijo de capturas).
"""
import asyncio, json, os, re, subprocess, sys, tempfile, time
from datetime import date, timedelta
from playwright.async_api import async_playwright

APP = os.environ.get("DIST", os.path.join(os.path.dirname(__file__), "..", "..", "dist"))
PORT = 8779
B = f"http://localhost:{PORT}/"
OUT = os.environ.get("OUT", os.path.join(tempfile.gettempdir(), "bitacora-2b-"))
FAILS: list[str] = []
PASSES = 0


def check(cond, msg):
    global PASSES
    if cond:
        PASSES += 1; print("  ok  ", msg)
    else:
        FAILS.append(msg); print("  FALLA", msg)


READ = """async (key) => {
  const db = await new Promise((ok) => { const r = indexedDB.open('keyval-store'); r.onsuccess = () => ok(r.result); });
  const v = await new Promise((ok) => { const r = db.transaction('keyval').objectStore('keyval').get(key); r.onsuccess = () => ok(r.result); });
  return v ? JSON.parse(v) : null;
}"""
WRITE = """async ([key, val]) => {
  const db = await new Promise((ok) => { const r = indexedDB.open('keyval-store'); r.onupgradeneeded = () => r.result.createObjectStore('keyval'); r.onsuccess = () => ok(r.result); });
  await new Promise((ok) => { const t = db.transaction('keyval', 'readwrite'); t.objectStore('keyval').put(val, key); t.oncomplete = ok; });
}"""
OVERFLOW = "() => document.documentElement.scrollWidth - innerWidth"


async def state(page):
    await page.wait_for_timeout(300)
    return (await page.evaluate(READ, "bitacora-v1"))["state"]


async def seen(page, text, timeout=4000):
    """Espera a que aparezca un texto (las pantallas tienen una transición corta)."""
    try:
        await page.get_by_text(text).first.wait_for(timeout=timeout); return True
    except Exception:
        return False


async def cont(page):
    await page.get_by_role("button", name="Continuar").click(); await page.wait_for_timeout(250)


def v2_user():
    """Usuario existente con datos v2 (antes de esta fase): objetivos propios y registros de días pasados."""
    d0 = (date.today() - timedelta(days=3)).isoformat()
    food = {"name": "Arroz", "unit": "g", "per100": {"kcal": 130, "protein": 2.7}, "quality": "estimado", "state": "cocido"}
    settings = {"name": "Mar", "theme": "light", "targets": {"entreno": {"kcal": 2000, "protein": 120}, "descanso": {"kcal": 2000, "protein": 120}},
                "weekPattern": ["descanso"] * 7, "microRefs": {}, "goalWeight": 70,
                "reminders": {"water": True, "meals": True, "mealTimes": ["08:30", "14:30", "20:30"], "supplements": True, "backup": True},
                "onboarded": True, "includeToday": False}
    st = {"entries": [{"id": "e1", "date": d0, "time": "13:00", "meal": "comida", "foodId": "arroz", "food": food, "grams": 1500, "qty": 1, "servingLabel": "g", "createdAt": 1}],
          "water": [], "weights": [{"id": "w1", "date": d0, "kg": 68.2}], "supplements": [], "suppLogs": [], "purchases": [], "templates": [],
          "customFoods": [], "favorites": [], "dayTypes": {}, "settings": settings}
    return d0, json.dumps({"state": st, "version": 2})


async def main():
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--directory", APP], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    tmp = tempfile.mkdtemp(prefix="bitacora-2b-")
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=["--no-sandbox"])

            # ------------------------------------------------------------------
            print("Primer uso incompleto: se guarda lo capturado y no bloquea la app")
            ctx = await b.new_context(viewport={"width": 360, "height": 740}, color_scheme="light")
            page = await ctx.new_page(); errs = []
            page.on("pageerror", lambda e: errs.append(str(e)))
            await page.goto(B, wait_until="networkidle"); await page.wait_for_timeout(600)
            check(await page.get_by_role("dialog").get_by_text("Bienvenido a Bitácora").count() == 1, "usuario nuevo ve el primer uso")
            await page.get_by_role("button", name="Empezar", exact=True).click()
            await page.get_by_label("Nombre o apodo").fill("Sam"); await cont(page)
            await page.get_by_label("Edad en años").fill("16"); await cont(page)
            await page.get_by_role("button", name="Paso anterior").click(); await page.wait_for_timeout(250)
            check(await page.get_by_label("Edad en años").input_value() == "16", "«Atrás» conserva lo escrito")
            await cont(page)
            await page.reload(wait_until="networkidle"); await page.wait_for_timeout(500)
            s = await state(page)
            check(s["settings"]["name"] == "Sam" and s["settings"]["profile"].get("birthYear") == date.today().year - 16, "lo capturado sobrevive a cerrar la app a la mitad")
            check(s["settings"]["onboarded"] is False, "sigue pendiente el primer uso")
            await page.get_by_role("button", name="Empezar", exact=True).click()
            for _ in range(10):  # omitir hasta el resultado
                if await page.get_by_role("button", name="Omitir").count(): await page.get_by_role("button", name="Omitir").click(); await page.wait_for_timeout(200)
                else: await cont(page)
                await page.wait_for_timeout(250)
                if await page.get_by_text("Tu punto de partida").count(): break
            check(await seen(page, "Para menores de 18 años no calculamos objetivos automáticos"), "menor de edad: no se generan objetivos automáticos")
            await page.get_by_role("button", name="Lo decido después").click(); await page.wait_for_timeout(500)
            s = await state(page)
            check(s["settings"]["onboarded"] is True and not any(s["settings"]["targets"]["entreno"].values()), "«Lo decido después» entra a la app sin objetivos inventados")
            await page.goto(B + "#perfil"); await page.wait_for_timeout(600)
            check(await seen(page, re.compile(r"^Completa tu perfil · \d de 7$")), "Perfil invita a completar lo que falta")
            check(not errs, f"sin errores de página ({errs[:2]})")
            await ctx.close()

            # ------------------------------------------------------------------
            print("Primer uso completo: recomposición sin peso meta, decimales y estimación")
            ctx = await b.new_context(viewport={"width": 390, "height": 844}, color_scheme="dark", accept_downloads=True)
            page = await ctx.new_page()
            await page.goto(B, wait_until="networkidle"); await page.wait_for_timeout(600)
            await page.get_by_role("button", name="Empezar", exact=True).click()
            await page.get_by_label("Nombre o apodo").fill("Alex"); await cont(page)
            await page.get_by_label("Edad en años").fill("31"); await cont(page)
            await page.get_by_role("radio", name="Prefiero no decirlo").click(); await cont(page)
            await page.get_by_label("Estatura en centímetros").fill("168,5"); await cont(page)
            await page.get_by_role("radio", name="lb").click(); await page.wait_for_timeout(150)
            await page.get_by_label("Peso actual en lb").fill("154.3"); await cont(page)
            await page.get_by_role("radio", name="Recomposición corporal").click(); await cont(page)
            check(await seen(page, "No hace falta un peso meta"), "recomposición explica que no hace falta peso meta")
            await cont(page)  # sin peso meta
            await page.get_by_role("radio", name="Ligero").click(); await cont(page)
            await page.get_by_role("radio", name="3").click(); await cont(page)
            await page.get_by_role("button", name="Vegetariano").click(); await cont(page)
            check(await seen(page, "Estimación para empezar"), "recomposición sin peso meta sí produce estimación")
            check(await page.evaluate(OVERFLOW) <= 0, "resultado sin desborde horizontal a 390 px")
            await page.get_by_role("button", name="Guardar y empezar").click(); await page.wait_for_timeout(600)
            s = await state(page); pr = s["settings"]["profile"]
            check(pr["heightCm"] == 168.5, "estatura con coma decimal 168,5 → 168.5")
            check(abs(s["weights"][0]["kg"] - 69.99) < 0.05, f"154.3 lb se guarda como ~70 kg ({s['weights'][0]['kg']})")
            check(pr["units"]["weight"] == "lb" and pr.get("sex") is None, "unidad lb guardada y sexo omitido")
            check(pr["goal"] == "recomposicion" and s["settings"].get("goalWeight") is None, "recomposición sin peso meta")
            check(pr["targetsSource"] == "estimado" and pr["estimate"]["method"] == "mifflin-promedio", "objetivos marcados como estimados (promedio sin sexo)")
            t = s["settings"]["targets"]["entreno"]
            check(t["kcal"] % 50 == 0 and t["protein"] == 140, f"redondeo sin falsa precisión y proteína 2 g/kg ({t})")
            check(s["settings"]["weekPattern"].count("entreno") == 3, "3 días de entrenamiento → semana tipo")
            check(pr["diet"]["prefs"] == ["vegetariano"], "preferencia alimentaria guardada")
            await page.goto(B + "#resumen"); await page.wait_for_timeout(500)
            check(await page.get_by_text("lb", exact=True).count() >= 1, "el Resumen muestra el peso en lb")

            print("Edición del perfil y persistencia")
            await page.goto(B + "#perfil"); await page.wait_for_timeout(600)
            await page.get_by_role("button", name="Editar perfil").click(); await page.wait_for_timeout(300)
            await page.get_by_label("Estatura en centímetros").fill("300"); await page.keyboard.press("Tab")
            check(await page.get_by_text("Escribe una estatura entre 100 y 250 cm.").count() == 1, "estatura fuera de rango muestra error")
            await page.get_by_label("Estatura en centímetros").fill("170")
            await page.get_by_role("button", name="Listo").click(); await page.wait_for_timeout(300)
            await page.reload(wait_until="networkidle"); await page.wait_for_timeout(600)
            check((await state(page))["settings"]["profile"]["heightCm"] == 170, "la edición sobrevive a recargar (estatura 300 no se guardó)")
            await page.get_by_label("Calorías (kcal) · entreno").fill("2150")
            s = await state(page)
            check(s["settings"]["profile"]["targetsSource"] == "personalizado", "editar a mano cambia el origen a «personalizados»")
            check(await page.get_by_text("Personalizados por ti").count() == 1, "Perfil distingue objetivos personalizados de estimados")
            await page.screenshot(path=OUT + "perfil-oscuro.png", full_page=True)

            print("Exportar e importar el perfil")
            async with page.expect_download() as dl: await page.get_by_role("button", name="Respaldo completo").click()
            backup_path = os.path.join(tmp, "respaldo.json"); await (await dl.value).save_as(backup_path)
            bk = json.load(open(backup_path, encoding="utf-8"))
            check(bk["version"] == 3 and bk["data"]["settings"]["profile"]["goal"] == "recomposicion", "el respaldo incluye el perfil")
            await ctx.close()
            ctx = await b.new_context(viewport={"width": 390, "height": 844})
            page = await ctx.new_page()
            await page.goto(B, wait_until="networkidle"); await page.wait_for_timeout(500)
            await page.get_by_text("Empezar en blanco").click(); await page.wait_for_timeout(300)
            await page.goto(B + "#perfil"); await page.wait_for_timeout(500)
            async with page.expect_file_chooser() as fc: await page.get_by_role("button", name="Cargar respaldo").click()
            await (await fc.value).set_files(backup_path); await page.wait_for_timeout(800)
            s = await state(page)
            check(s["settings"]["profile"]["heightCm"] == 170 and s["settings"]["name"] == "Alex", "importar trae el perfil")
            await ctx.close()

            # ------------------------------------------------------------------
            print("Usuario existente (datos v2): migración sin pérdida y sin repetir el primer uso")
            ctx = await b.new_context(viewport={"width": 1440, "height": 900}, color_scheme="light")
            page = await ctx.new_page()
            await page.goto(B, wait_until="domcontentloaded")
            d0, raw = v2_user()
            # escribir los datos v2 antes de que la app los lea: página en blanco del mismo origen
            await page.goto(B + "manifest.webmanifest")
            await page.evaluate("async () => { await new Promise(r => { const q = indexedDB.deleteDatabase('keyval-store'); q.onsuccess = q.onerror = q.onblocked = r; }); }")
            await page.evaluate(WRITE, ["bitacora-v1", raw])
            await page.goto(B, wait_until="networkidle"); await page.wait_for_timeout(800)
            check(await page.get_by_text("Bienvenido a Bitácora").count() == 0, "no se le obliga a repetir el primer uso")
            s = await state(page)
            check(len(s["entries"]) == 1 and s["entries"][0]["grams"] == 1500 and s["weights"][0]["kg"] == 68.2, "registros y pesos intactos")
            check(s["settings"]["targets"]["entreno"]["kcal"] == 2000 and s["settings"]["goalWeight"] == 70, "objetivos y peso meta intactos")
            check(s["settings"]["profile"]["targetsSource"] == "personalizado", "sus objetivos quedan marcados como personalizados")
            copy = await page.evaluate(READ, "bitacora-antes-de-v3")
            check(copy is not None and json.loads(copy["raw"])["version"] == 2, "se guardó una copia intacta antes de migrar")

            print("Historial: cambiar objetivos no reescribe días pasados")
            await page.goto(B + "#perfil"); await page.wait_for_timeout(600)
            await page.get_by_label("Calorías (kcal) · entreno").fill("2600")
            s = await state(page)
            hist = s["settings"]["targetsHistory"]
            check(len(hist) == 1 and hist[0]["targets"]["entreno"]["kcal"] == 2000 and hist[0]["until"] == (date.today() - timedelta(days=1)).isoformat(), "los objetivos anteriores valen hasta ayer")
            await page.goto(B + "#analisis"); await page.wait_for_timeout(800)
            check(await page.evaluate(OVERFLOW) <= 0, "Análisis sin desborde en escritorio")
            await page.goto(B + "#perfil"); await page.wait_for_timeout(500)
            await page.screenshot(path=OUT + "perfil-claro-escritorio.png", full_page=True)

            print("Sin conexión")
            await page.evaluate("async () => { await navigator.serviceWorker.register('./sw.js'); await navigator.serviceWorker.ready; }")
            await page.reload(wait_until="networkidle"); await page.wait_for_timeout(500)
            await ctx.set_offline(True)
            await page.reload(wait_until="load"); await page.wait_for_timeout(1200)
            check(await page.get_by_role("button", name="Editar perfil").count() == 1, "Perfil abre sin conexión")
            check((await state(page))["settings"]["profile"]["targetsSource"] == "personalizado", "el perfil se lee sin conexión")
            await ctx.close()
            await b.close()
    finally:
        srv.terminate()
    print(f"\n{PASSES} verificaciones correctas, {len(FAILS)} fallidas")
    if FAILS:
        print("Fallas:"); [print(" -", f) for f in FAILS]; sys.exit(1)


asyncio.run(main())
