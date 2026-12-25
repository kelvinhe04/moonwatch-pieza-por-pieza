"""Convierte alturas en mapas de normales y comprime las texturas a WebP."""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d

Image.MAX_IMAGE_PIXELS = None
SRC, DST = "blender/out", "public/tex"
os.makedirs(DST, exist_ok=True)
rng = np.random.default_rng(1969)


def normal(h, strength, wrap=False):
    m = "wrap" if wrap else "edge"
    p = np.pad(h, 1, mode=m)
    dx = (p[1:-1, 2:] - p[1:-1, :-2]) * strength
    dy = (p[2:, 1:-1] - p[:-2, 1:-1]) * strength
    n = np.dstack([-dx, dy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return Image.fromarray(((n * 0.5 + 0.5) * 255 + 0.5).astype("uint8"))


def gray(name):
    return np.asarray(Image.open(f"{SRC}/{name}.png").convert("L")).astype("float32") / 255


def save(im, name, q=90, size=None, small=None):
    if size:
        im = im.resize((size, size), Image.LANCZOS)
    im.save(f"{DST}/{name}.webp", quality=q, method=5)
    if small:
        im.resize((small, small), Image.LANCZOS).save(f"{DST}/{name}.sm.webp", quality=q, method=5)
    print(name, os.path.getsize(f"{DST}/{name}.webp") // 1024, "KB")


def main():
    for n in ("dial", "bezel"):
        save(Image.open(f"{SRC}/{n}.png").convert("RGB"), n, 88, small=2048)
    save(Image.open(f"{SRC}/caseback_ink.png").convert("RGB"), "caseback", 84, 2048, 1024)
    save(Image.open(f"{SRC}/bridge_color.png").convert("RGB"), "bridge", 88, small=1024)

    # Fondo: grabado + relieve + arenado del medallon
    h = gray("caseback_height")
    S = h.shape[0]
    yy, xx = np.mgrid[0:S, 0:S].astype("float32")
    r = np.hypot(xx - S / 2, yy - S / 2) / (S / 2) * 19.0
    h = gaussian_filter(h, 2.2) * 0.65 + gaussian_filter(h, 5) * 0.35
    sand = gaussian_filter(rng.normal(size=(S, S)).astype("float32"), 1.6)
    h += np.where(r < 6.95, sand * 0.10, 0)
    brush = gaussian_filter1d(rng.normal(size=(S, S)).astype("float32"), 60, axis=0)
    h += np.where((r > 8.6) & (r < 14.4), brush * 0.05, 0)
    save(normal(h, 7.5), "caseback_n", 88, 2048, 1024)

    # Puentes: Cotes de Geneve y texto grabado
    S = 2048
    R = 13.8
    g = gray("bridge_height")
    yy, xx = np.mgrid[0:S, 0:S].astype("float32")
    x = (xx / S * 2 - 1) * R
    y = (yy / S * 2 - 1) * R
    P = 2.97
    t = ((x + 8.34) % P) / P - 0.5
    waves = -(t * 2) ** 2 * 6.0
    lines = np.sin((y + (t * P) ** 2 / 3.4) * 2 * np.pi / 0.115) * 0.26
    grit = gaussian_filter1d(rng.normal(size=(S, S)).astype("float32"), 14, axis=1) * 0.12
    save(normal(waves + lines + grit + gaussian_filter(g, 1.0) * 1.6, 0.62), "bridge_n", 88, small=1024)

    # Perlage: circulos solapados
    S = 1024
    h = np.zeros((S, S), "float32")
    px = S / (2 * R)
    step, rad = 0.82, 0.62
    n = int(2 * R / step) + 2
    yy, xx = np.mgrid[0:S, 0:S].astype("float32")
    for j in range(n):
        for i in range(n):
            cx = (i * step + (j % 2) * step / 2) * px
            cy = j * step * 0.866 * px
            a = int(rad * px) + 2
            y0, y1, x0, x1 = max(0, int(cy) - a), min(S, int(cy) + a), max(0, int(cx) - a), min(S, int(cx) + a)
            if y1 <= y0 or x1 <= x0:
                continue
            d = np.hypot(xx[y0:y1, x0:x1] - cx, yy[y0:y1, x0:x1] - cy) / px
            m = d < rad
            h[y0:y1, x0:x1] = np.where(m, np.sin(d * 2 * np.pi / 0.13) * 0.35 + d * 1.7, h[y0:y1, x0:x1])
    save(normal(h, 0.7), "perlage_n", 86)

    # Cepillado que se repite: vetas a lo largo de U
    S = 1024
    def veta(largo, ancho):
        f = gaussian_filter1d(rng.normal(size=(S, S)).astype("float32"), largo, axis=1, mode="wrap")
        f = gaussian_filter1d(f, ancho, axis=0, mode="wrap")
        return f / f.std()

    streak = veta(60, 0.6) * 0.5 + veta(150, 1.6) * 0.8 + veta(300, 4) * 0.9
    save(normal(streak, 0.4, True), "brush_n", 86)
    # Las mismas vetas en claro y oscuro: a media distancia el relieve ya no se ve
    tono = veta(60, 0.6) * 0.55 + veta(150, 1.4) * 0.75 + veta(300, 3) * 0.3
    save(Image.fromarray((np.clip(0.84 + tono * 0.042, 0.6, 1) * 255).astype("uint8")), "brush", 80)

    # Grano fino de la esfera y del aluminio anodizado
    S = 512
    g = gaussian_filter(rng.normal(size=(S, S)).astype("float32"), 1.1, mode="wrap")
    g2 = gaussian_filter(rng.normal(size=(S, S)).astype("float32"), 3.0, mode="wrap") * 2.4
    save(normal(g + g2, 1.0, True), "grain_n", 88)

    ao = f"{SRC}/ao.png"
    if os.path.exists(ao):
        # El fondo sin hornear se rellena con el vecino mas cercano: si queda
        # negro, los mipmaps ensucian los bordes de las piezas a lo lejos.
        from scipy.ndimage import distance_transform_edt
        a = np.asarray(Image.open(ao).convert("L"))
        i = distance_transform_edt(a == 0, return_distances=False, return_indices=True)
        save(Image.fromarray(a[tuple(i)]), "ao", 80, 4096, 2048)


main()
