"""Prueba de punta a punta con verificaciones. Requiere `npm run build` antes.

Sale con código 1 si alguna verificación falla. Uso: python scripts/e2e/flow.py
Variables opcionales: DIST (carpeta compilada), OUT (prefijo de capturas).
"""
import asyncio, json, os, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright

APP = os.environ.get("DIST", os.path.join(os.path.dirname(__file__), "..", "..", "dist"))
PORT = 8778
B = f"http://localhost:{PORT}/"
OUT = os.environ.get("OUT", os.path.join(tempfile.gettempdir(), "bitacora-e2e-"))
FAILS: list[str] = []
PASSES = 0


def check(cond, msg):
    global PASSES
    if cond:
        PASSES += 1
        print("  ok  ", msg)
    else:
        FAILS.append(msg)
        print("  FALLA", msg)


# Lee el estado guardado directamente de IndexedDB (lo mismo que se recupera al recargar).
READ_DB = """async () => {
  const db = await new Promise((ok, ko) => { const r = indexedDB.open('keyval-store'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  const v = await new Promise((ok) => { const r = db.transaction('keyval').objectStore('keyval').get('bitacora-v1'); r.onsuccess = () => ok(r.result); });
  return v ? JSON.parse(v) : null;
}"""
OVERFLOW = "() => document.documentElement.scrollWidth - innerWidth"


async def state(page):
    await page.wait_for_timeout(250)
    return (await page.evaluate(READ_DB))["state"]


async def main():
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--directory", APP], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    tmp = tempfile.mkdtemp(prefix="bitacora-e2e-")
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=["--no-sandbox"])
            ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, accept_downloads=True)
            page = await ctx.new_page(); errs = []
            page.on("pageerror", lambda e: errs.append("PAGEERR " + str(e)))
            page.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
            await page.goto(B, wait_until="networkidle"); await page.wait_for_timeout(600)
            await page.get_by_text("Empezar en blanco").click(); await page.wait_for_timeout(400)

            print("Perfil: números con decimales")
            await page.goto(B + "#perfil"); await page.wait_for_timeout(500)
            await page.get_by_label("Calorías (kcal) · entreno").fill("2200.5")
            await page.get_by_label("Proteína (g) · entreno").fill("130,5")
            # El peso meta ahora vive en «Editar perfil → Objetivo» (Fase 2B); se revisa igual que antes.
            await page.get_by_role("button", name="Editar perfil").click(); await page.wait_for_timeout(400)
            await page.get_by_role("radio", name="Objetivo").click(); await page.wait_for_timeout(200)
            await page.get_by_label("Peso meta (opcional) en kg").fill("72.5")
            await page.get_by_label("Peso meta (opcional) en kg").fill("abc"); await page.get_by_role("radio", name="Recomposición corporal").focus()
            meta_err = await page.get_by_text("Escribe un valor entre 30 y 300 kg.").count() == 1
            await page.get_by_role("button", name="Listo").click(); await page.wait_for_timeout(300)
            await page.get_by_label("Vitamina B12 (µg)").fill("2.4")
            s = await state(page)
            check(s["settings"]["targets"]["entreno"].get("kcal") == 2200.5, f"kcal 2200.5 se guarda como 2200.5 (guardado: {s['settings']['targets']['entreno'].get('kcal')})")
            check(s["settings"]["targets"]["entreno"].get("protein") == 130.5, "proteína con coma decimal 130,5 → 130.5")
            check(s["settings"].get("goalWeight") == 72.5, f"peso meta 72.5 se guarda (guardado: {s['settings'].get('goalWeight')})")
            check(s["settings"]["microRefs"].get("vitB12") == 2.4, f"B12 2.4 no se convierte en 24 (guardado: {s['settings']['microRefs'].get('vitB12')})")
            check(meta_err, "texto inválido muestra un error")
            check((await state(page))["settings"].get("goalWeight") == 72.5, "texto inválido no borra el valor guardado")
            await page.get_by_label("Calorías (kcal) · entreno").fill("2200")
            await page.get_by_label("Proteína (g) · entreno").fill("130")

            print("Suplemento y toma")
            await page.goto(B + "#suplementos"); await page.wait_for_timeout(500)
            await page.get_by_role("button", name="Agregar suplemento").click(); await page.wait_for_timeout(400)
            await page.get_by_text("Omega-3", exact=True).first.click()
            await page.get_by_label("Precio (MXN)").fill("389.50"); await page.get_by_label("Porciones por envase").fill("120")
            await page.get_by_role("button", name="Agregar suplemento").last.click(); await page.wait_for_timeout(600)
            await page.get_by_role("button", name="Marcar Omega-3 como tomado").first.click(); await page.wait_for_timeout(300)
            s = await state(page)
            check(len(s["supplements"]) == 1 and s["supplements"][0]["price"] == 389.5, "suplemento con precio decimal 389.50")
            check(len(s["suppLogs"]) == 1, "toma registrada")

            print("Comida, agua y peso")
            await page.goto(B + "#nutricion"); await page.wait_for_timeout(500)
            await page.get_by_role("button", name="Agregar a Comida").click(); await page.wait_for_timeout(400)
            await page.get_by_label("Buscar alimento").fill("pechga empanisada"); await page.wait_for_timeout(300)
            await page.get_by_text("Pechuga empanizada", exact=True).first.click(); await page.wait_for_timeout(300)
            await page.get_by_role("button", name="Agregar", exact=True).click(); await page.wait_for_timeout(500)
            await page.get_by_role("button", name="Registro rápido").click(); await page.wait_for_timeout(300)
            await page.get_by_role("button", name="Agua").last.click(); await page.wait_for_timeout(300)
            await page.get_by_role("button", name="500 ml").click(); await page.keyboard.press("Escape"); await page.wait_for_timeout(300)
            await page.get_by_role("button", name="Registro rápido").click(); await page.wait_for_timeout(300)
            await page.get_by_role("button", name="Peso").last.click(); await page.wait_for_timeout(300)
            await page.get_by_label("Peso (kg)").fill("75,2"); await page.get_by_role("button", name="Guardar peso").click(); await page.wait_for_timeout(400)
            s = await state(page)
            check(len(s["entries"]) == 1 and s["entries"][0]["food"]["name"] == "Pechuga empanizada", "búsqueda con errores de dedo encuentra y registra el alimento")
            check(sum(w["ml"] for w in s["water"]) == 500, "agua 500 ml")
            check([w["kg"] for w in s["weights"]] == [75.2], "peso con coma decimal 75,2")

            print("Planificador")
            await page.goto(B + "#planificador"); await page.wait_for_timeout(500)
            await page.get_by_role("button", name="Semana siguiente").click(); await page.wait_for_timeout(300)
            await page.get_by_role("button", name="Planificar Comida").click(); await page.wait_for_timeout(300)
            await page.get_by_label("Buscar alimento").fill("enmoladas"); await page.wait_for_timeout(300)
            await page.get_by_text("Enmoladas", exact=True).first.click(); await page.wait_for_timeout(300)
            await page.get_by_role("button", name="Planificar", exact=True).click(); await page.wait_for_timeout(400)
            await page.get_by_role("button", name="Lista de compras").click(); await page.wait_for_timeout(400)
            items = await page.locator("label span.flex-1").all_text_contents()
            check("Tortilla de maíz" in items, "lista de compras desglosa la receta")
            await page.keyboard.press("Escape")
            s = await state(page)
            check(sum(1 for e in s["entries"] if e.get("planned")) == 1, "planificado guardado sin contar como real")

            print("Análisis y desbordes")
            await page.goto(B + "#analisis"); await page.wait_for_timeout(800)
            check(await page.get_by_text("Los promedios no incluyen hoy").count() == 1, "los promedios excluyen hoy por defecto")
            await page.screenshot(path=OUT + "f_analisis.png")
            for r in ["resumen", "nutricion", "suplementos", "planificador", "analisis", "perfil"]:
                await page.goto(B + "#" + r); await page.wait_for_timeout(400)
                check(await page.evaluate(OVERFLOW) <= 0, f"sin desborde horizontal en #{r} a 390 px")

            print("Exportar")
            await page.goto(B + "#perfil"); await page.wait_for_timeout(400)
            async with page.expect_download() as dl: await page.get_by_role("button", name="Diario CSV").click()
            txt = open(await (await dl.value).path(), encoding="utf-8-sig").read()
            check(txt.splitlines()[0].startswith("fecha,hora,comida") and len(txt.splitlines()) == 3, "CSV con encabezado y 2 filas")
            async with page.expect_download() as dl: await page.get_by_role("button", name="Respaldo completo").click()
            backup = json.load(open(await (await dl.value).path(), encoding="utf-8"))
            check(backup["app"] == "bitacora" and backup["version"] == 3 and len(backup["data"]["entries"]) == 2, "respaldo JSON v3 completo")
            check("profile" in backup["data"]["settings"] and "targetsHistory" in backup["data"]["settings"], "el respaldo incluye el perfil y el historial de objetivos")
            check((await state(page))["settings"].get("lastBackupAt"), "exportar anota la fecha del último respaldo")

            print("Importación estricta")
            before = await state(page)
            bad_files = {
                "objetivos nulos": {"app": "bitacora", "version": 2, "data": {"settings": {**backup["data"]["settings"], "targets": None}}},
                "registro sin alimento": {"app": "bitacora", "version": 2, "data": {"entries": [{k: v for k, v in backup["data"]["entries"][0].items() if k != "food"} | {"id": "otro"}]}},
                "versión futura": {"app": "bitacora", "version": 99, "data": {}},
            }
            for name, content in bad_files.items():
                path = os.path.join(tmp, "malo.json"); json.dump(content, open(path, "w"))
                await page.locator("input[type=file]").first.set_input_files(path); await page.wait_for_timeout(500)
                check(await page.get_by_text("No se cargó el respaldo").count() == 1, f"respaldo con {name} se rechaza con mensaje")
                await page.keyboard.press("Escape"); await page.wait_for_timeout(200)
                check(await state(page) == before, f"respaldo con {name} no cambia ningún dato")
            path = os.path.join(tmp, "roto.json"); open(path, "w").write("{no es json")
            await page.locator("input[type=file]").first.set_input_files(path); await page.wait_for_timeout(500)
            check(await page.get_by_text("El archivo no es un JSON válido.").count() == 1, "JSON roto se rechaza")
            await page.keyboard.press("Escape")
            good = json.loads(json.dumps(backup)); good["data"]["water"].append({"id": "importada", "date": good["data"]["water"][0]["date"], "time": "07:00", "ml": 250})
            path = os.path.join(tmp, "bueno.json"); json.dump(good, open(path, "w"))
            await page.locator("input[type=file]").first.set_input_files(path); await page.wait_for_timeout(600)
            s = await state(page)
            check(len(s["water"]) == 2 and len(s["entries"]) == 2, "respaldo válido agrega solo lo nuevo (sin duplicados)")
            await page.get_by_role("button", name="Deshacer").click(); await page.wait_for_timeout(500)
            check(len((await state(page))["water"]) == 1, "«Deshacer» revierte la importación")

            print("Demo sin huérfanos")
            await page.get_by_role("button", name="Cargar", exact=True).click(); await page.wait_for_timeout(600)
            await page.goto(B + "#suplementos"); await page.wait_for_timeout(500)
            s = await state(page)
            demo_supp = next(x for x in s["supplements"] if x.get("demo"))
            await page.get_by_role("button", name=f"Marcar {demo_supp['name']} como tomado").first.click(); await page.wait_for_timeout(300)
            await page.get_by_role("button", name="Eliminarlos").click(); await page.wait_for_timeout(500)
            s = await state(page)
            ids = {x["id"] for x in s["supplements"]}
            check(all(l["suppId"] in ids for l in s["suppLogs"]), "ninguna toma queda sin su suplemento")
            check(not any(x.get("demo") for k in ["entries", "water", "weights", "suppLogs", "supplements"] for x in s[k]), "no queda nada marcado como demo")
            check(len(s["entries"]) == 2 and [w["kg"] for w in s["weights"]] == [75.2], "los datos reales siguen intactos")

            print("Persistencia")
            await page.goto(B + "#resumen"); await page.reload(wait_until="networkidle"); await page.wait_for_timeout(800)
            check(await page.locator("text=kcal restantes").count() >= 1, "Resumen carga tras recargar")
            check(await page.locator("text=75.2").count() >= 1, "el peso sigue después de recargar")
            await page.screenshot(path=OUT + "f_overview.png")

            print("Datos dañados en el almacenamiento")
            await page.evaluate("""async () => {
              const db = await new Promise((ok) => { const r = indexedDB.open('keyval-store'); r.onsuccess = () => ok(r.result); });
              const st = await new Promise((ok) => { const r = db.transaction('keyval').objectStore('keyval').get('bitacora-v1'); r.onsuccess = () => ok(JSON.parse(r.result)); });
              st.state.settings.targets = null; st.state.entries.push({ id: 'roto' });
              await new Promise((ok) => { const t = db.transaction('keyval', 'readwrite'); t.objectStore('keyval').put(JSON.stringify(st), 'bitacora-v1'); t.oncomplete = ok; });
            }""")
            await page.reload(wait_until="networkidle"); await page.wait_for_timeout(900)
            check(await page.locator("main").count() == 1, "la app abre (no queda en blanco) con datos dañados")
            check(await page.get_by_text("Encontramos datos dañados").count() == 1, "avisa que reparó los datos")
            s = await state(page)
            check(len(s["entries"]) == 2 and s["settings"]["targets"] == {"entreno": {}, "descanso": {}}, "conserva lo válido y restaura solo lo dañado")

            print("Pantalla de recuperación")
            await page.evaluate("""async () => {
              const db = await new Promise((ok) => { const r = indexedDB.open('keyval-store'); r.onsuccess = () => ok(r.result); });
              const st = await new Promise((ok) => { const r = db.transaction('keyval').objectStore('keyval').get('bitacora-v1'); r.onsuccess = () => ok(JSON.parse(r.result)); });
              st.version = 99;
              await new Promise((ok) => { const t = db.transaction('keyval', 'readwrite'); t.objectStore('keyval').put(JSON.stringify(st), 'bitacora-v1'); t.oncomplete = ok; });
            }""")
            await page.reload(wait_until="networkidle"); await page.wait_for_timeout(800)
            check(await page.get_by_text("Algo salió mal").count() == 1, "datos de una versión futura muestran la pantalla de recuperación")
            async with page.expect_download() as dl: await page.get_by_role("button", name="Descargar copia de emergencia").click()
            raw = json.loads(open(await (await dl.value).path(), encoding="utf-8").read())
            check(raw["version"] == 99 and len(raw["state"]["entries"]) == 2, "la copia de emergencia contiene los datos tal cual")
            errs[:] = [e for e in errs if "versión más nueva" not in e]

            check(not errs, f"sin errores en consola ({errs[:3]})")
            await b.close()
    finally:
        srv.terminate()
    print(f"\n{PASSES} verificaciones correctas, {len(FAILS)} fallidas")
    if FAILS:
        print("Fallas:\n - " + "\n - ".join(FAILS)); sys.exit(1)

asyncio.run(main())
