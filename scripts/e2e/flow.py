import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
import os
APP=os.environ.get("DIST", os.path.join(os.path.dirname(__file__), "..", "..", "dist")); B="http://localhost:8778/"; OUT=os.environ.get("OUT", "/tmp/bitacora-e2e-")
async def main():
    srv=subprocess.Popen([sys.executable,"-m","http.server","8778","--directory",APP],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(args=["--no-sandbox"])
            ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,accept_downloads=True)
            page=await ctx.new_page(); errs=[]
            page.on("pageerror",lambda e:errs.append("PAGEERR "+str(e)))
            page.on("console",lambda m: errs.append("console: "+m.text) if m.type=="error" and "Failed to load resource" not in m.text else None)
            await page.goto(B,wait_until="networkidle"); await page.wait_for_timeout(600)
            await page.get_by_text("Empezar en blanco").click(); await page.wait_for_timeout(400)
            await page.screenshot(path=OUT+"f_empty.png")
            # objetivos
            await page.goto(B+"#perfil"); await page.wait_for_timeout(500)
            inputs=page.locator("input[placeholder='—']")
            await inputs.nth(0).fill("2200"); await inputs.nth(1).fill("130")
            # suplemento
            await page.goto(B+"#suplementos"); await page.wait_for_timeout(500)
            await page.get_by_role("button",name="Agregar suplemento").click(); await page.wait_for_timeout(400)
            await page.get_by_text("Omega-3",exact=True).first.click()
            await page.get_by_label("Precio (MXN)").fill("389"); await page.get_by_label("Porciones por envase").fill("120")
            await page.get_by_role("button",name="Agregar suplemento").last.click(); await page.wait_for_timeout(600)
            cards=await page.locator("h3").all_text_contents(); print("supp h3:",[c for c in cards if "Omega" in c])
            await page.get_by_role("button",name="Marcar Omega-3 como tomado").first.click(); await page.wait_for_timeout(300)
            # comida
            await page.goto(B+"#nutricion"); await page.wait_for_timeout(500)
            await page.get_by_role("button",name="Agregar a Comida").click(); await page.wait_for_timeout(400)
            await page.get_by_label("Buscar alimento").fill("pechga empanisada"); await page.wait_for_timeout(300)
            await page.get_by_text("Pechuga empanizada",exact=True).first.click(); await page.wait_for_timeout(300)
            await page.get_by_role("button",name="Agregar",exact=True).click(); await page.wait_for_timeout(500)
            # agua y peso
            await page.get_by_role("button",name="Registro rápido").click(); await page.wait_for_timeout(300)
            await page.get_by_role("button",name="Agua").last.click(); await page.wait_for_timeout(300)
            await page.get_by_role("button",name="500 ml").click(); await page.keyboard.press("Escape"); await page.wait_for_timeout(300)
            await page.get_by_role("button",name="Registro rápido").click(); await page.wait_for_timeout(300)
            await page.get_by_role("button",name="Peso").last.click(); await page.wait_for_timeout(300)
            await page.get_by_label("Peso (kg)").fill("75.2"); await page.get_by_role("button",name="Guardar peso").click(); await page.wait_for_timeout(400)
            # planner
            await page.goto(B+"#planificador"); await page.wait_for_timeout(500)
            await page.get_by_role("button",name="Semana siguiente").click(); await page.wait_for_timeout(300)
            await page.get_by_role("button",name="Planificar Comida").click(); await page.wait_for_timeout(300)
            await page.get_by_label("Buscar alimento").fill("enmoladas"); await page.wait_for_timeout(300)
            await page.get_by_text("Enmoladas",exact=True).first.click(); await page.wait_for_timeout(300)
            await page.get_by_role("button",name="Planificar",exact=True).click(); await page.wait_for_timeout(400)
            await page.get_by_role("button",name="Lista de compras").click(); await page.wait_for_timeout(400)
            items=await page.locator("label span.flex-1").all_text_contents(); print("shopping:",items[:8])
            await page.keyboard.press("Escape")
            # analisis
            await page.goto(B+"#analisis"); await page.wait_for_timeout(800)
            await page.screenshot(path=OUT+"f_analisis.png")
            # export
            await page.goto(B+"#perfil"); await page.wait_for_timeout(400)
            async with page.expect_download() as dl: await page.get_by_role("button",name="Diario CSV").click()
            d=await dl.value; txt=open(await d.path(),encoding="utf-8-sig").read(); print("csv:",txt.splitlines()[:2])
            # persistencia
            await page.goto(B+"#resumen"); await page.reload(wait_until="networkidle"); await page.wait_for_timeout(800)
            print("kcal ring text:", (await page.locator("text=kcal restantes").count()), "| weight:", await page.locator("text=75.2").count())
            await page.screenshot(path=OUT+"f_overview.png")
            print("ERRORS:",errs)
            await b.close()
    finally: srv.terminate()
asyncio.run(main())
