#!/usr/bin/env python3
"""Genera los iconos PWA (192 y 512 px) de MiNegocio POS con PIL.

Diseño: cuadrado indigo (#4f46e5) con esquinas redondeadas y un glifo de
código de barras blanco — sin fuentes, determinista en cualquier máquina.

Uso: python3 scripts/gen-icons.py
"""
from PIL import Image, ImageDraw
import os

MARCA = (79, 70, 229, 255)  # indigo-600 #4f46e5
BLANCO = (255, 255, 255, 255)


def icono(tamano: int) -> Image.Image:
    img = Image.new("RGBA", (tamano, tamano), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    radio = int(tamano * 0.22)
    d.rounded_rectangle([0, 0, tamano - 1, tamano - 1], radius=radio, fill=MARCA)

    # Glifo de código de barras: barras verticales blancas de anchos variados
    u = tamano / 100  # unidad relativa
    barras = [  # (x_inicio, ancho) en unidades de 100
        (14, 5), (22, 9), (34, 5), (42, 13), (58, 5), (66, 9), (78, 5),
    ]
    for x, w in barras:
        d.rectangle([x * u, 30 * u, (x + w) * u, 62 * u], fill=BLANCO)
    # Línea de "escaneo" bajo las barras
    d.rounded_rectangle([40 * u, 70 * u, 60 * u, 76 * u], radius=3 * u, fill=BLANCO)
    return img


if __name__ == "__main__":
    destino = os.path.join(os.path.dirname(__file__), "..", "public", "icons")
    os.makedirs(destino, exist_ok=True)
    for tam in (192, 512):
        ruta = os.path.join(destino, f"icon-{tam}.png")
        icono(tam).save(ruta, "PNG")
        print(f"✓ {ruta}")
