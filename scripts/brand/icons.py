"""Genera los íconos de la PWA (public/icon-*.png) a partir del mismo dibujo que LogoMark.tsx.
Uso: python scripts/brand/icons.py   (requiere Playwright con Chromium).
El ícono usa el tema claro «Electric Blue»: fondo #3563E9, «b» blanca y punto cálido #FFB547.
La versión maskable deja el dibujo dentro de la zona segura (80 % central) sobre fondo lleno."""
import asyncio, os
from playwright.async_api import async_playwright

PUBLIC = os.path.join(os.path.dirname(__file__), "..", "..", "public")
MARK = '''<rect x="15" y="11" width="11" height="42" rx="5.5" fill="#FFFFFF"/>
<path d="M34 24 a14 14 0 1 1 0 28 a14 14 0 1 1 0 -28 Z M34 31.5 a6.5 6.5 0 1 0 0 13 a6.5 6.5 0 1 0 0 -13 Z" fill="#FFFFFF" fill-rule="evenodd"/>
<circle cx="48" cy="16" r="6" fill="#FFB547"/>'''

def svg(size, maskable):
    if maskable:  # fondo completo; dibujo reducido al 72 % y centrado
        inner = f'<rect width="64" height="64" fill="#3563E9"/><g transform="translate(9 9) scale(.72)">{MARK}</g>'
    else:  # cuadro redondeado; fondo transparente alrededor
        inner = f'<rect width="64" height="64" rx="16" fill="#3563E9"/>{MARK}'
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 64 64">{inner}</svg>'

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, size, mask in [("icon-180.png", 180, True), ("icon-192.png", 192, False), ("icon-512.png", 512, False), ("icon-maskable-512.png", 512, True)]:
            page = await b.new_page(viewport={"width": size, "height": size})
            await page.set_content(f'<html><body style="margin:0;background:transparent">{svg(size, mask)}</body></html>')
            await page.locator("svg").screenshot(path=os.path.join(PUBLIC, name), omit_background=True)
            await page.close()
        await b.close()
    print("íconos generados en public/")

asyncio.run(main())
