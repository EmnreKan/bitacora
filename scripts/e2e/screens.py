import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
import os
APP=os.environ.get("DIST", os.path.join(os.path.dirname(__file__), "..", "..", "dist")); OUT=os.environ.get("OUT", "/tmp/bitacora-e2e-")
async def main():
    srv=subprocess.Popen([sys.executable,"-m","http.server","8777","--directory",APP],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(args=["--no-sandbox"])
            ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2)
            page=await ctx.new_page(); errs=[]
            page.on("pageerror",lambda e:errs.append("PAGEERR "+str(e)))
            page.on("console",lambda m: errs.append("console: "+m.text) if m.type=="error" and "Failed to load resource" not in m.text else None)
            await page.goto("http://localhost:8777/",wait_until="networkidle"); await page.wait_for_timeout(800)
            await page.screenshot(path=OUT+"welcome.png")
            await page.get_by_text("Explorar con datos de demostración").click(); await page.wait_for_timeout(1500)
            await page.screenshot(path=OUT+"overview_m.png"); await page.screenshot(path=OUT+"overview_m_full.png",full_page=True)
            for r in ["nutricion","suplementos","planificador","analisis","perfil"]:
                await page.goto("http://localhost:8777/#"+r); await page.wait_for_timeout(1200)
                await page.screenshot(path=OUT+r+"_m.png",full_page=True)
            # add food flow
            await page.goto("http://localhost:8777/#nutricion"); await page.wait_for_timeout(800)
            await page.get_by_role("button",name="Agregar a Cena").click(); await page.wait_for_timeout(500)
            await page.get_by_label("Buscar alimento").fill("enchiladas de mole obenmoladas"); await page.wait_for_timeout(400)
            await page.screenshot(path=OUT+"search_m.png")
            await page.get_by_text("Enmoladas",exact=True).first.click(); await page.wait_for_timeout(500)
            await page.screenshot(path=OUT+"amount_m.png")
            await page.get_by_role("button",name="Agregar",exact=True).click(); await page.wait_for_timeout(700)
            # desktop
            await ctx.close()
            ctx2=await b.new_context(viewport={"width":1440,"height":900},device_scale_factor=1)
            page2=await ctx2.new_page(); page2.on("pageerror",lambda e:errs.append("PAGEERR2 "+str(e)))
            await page2.goto("http://localhost:8777/",wait_until="networkidle"); await page2.wait_for_timeout(500)
            await page2.get_by_text("Explorar con datos de demostración").click(); await page2.wait_for_timeout(1500)
            await page2.screenshot(path=OUT+"overview_d.png")
            await page2.goto("http://localhost:8777/#analisis"); await page2.wait_for_timeout(1500); await page2.screenshot(path=OUT+"analisis_d.png",full_page=True)
            await page2.goto("http://localhost:8777/#suplementos"); await page2.wait_for_timeout(1000); await page2.screenshot(path=OUT+"suplementos_d.png",full_page=True)
            await page2.evaluate("document.documentElement.classList.remove('dark')"); await page2.goto("http://localhost:8777/#resumen"); await page2.wait_for_timeout(800)
            await page2.evaluate("document.documentElement.classList.remove('dark')"); await page2.wait_for_timeout(300)
            await page2.screenshot(path=OUT+"overview_light_d.png")
            print("ERRORS:",errs[:20])
            await b.close()
    finally: srv.terminate()
asyncio.run(main())
