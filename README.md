# Moonwatch, pieza por pieza

Un Omega Speedmaster Professional (310.30.42.50.01.001) modelado en 3D que se
desarma mientras bajas por la página: cristal, bisel, agujas, esfera, caja y el
calibre 3861 en marcha. Va en hora, el cronógrafo funciona y los pulsadores
del propio reloj se pueden pulsar.

## Verlo en tu equipo

```
npm install
npm run dev
```

`npm run build` deja la web lista en `dist/` y `npm run deploy` la sube a la rama
`gh-pages`, que es la que se ve en
https://kelvinhe04.github.io/moonwatch-pieza-por-pieza/

## Cómo está hecho

| Carpeta | Qué hay |
| --- | --- |
| `blender/` | El modelo, escrito en Python. `watch.py` hace el exterior, `movement.py` el calibre, `kit.py` las herramientas y `bake.py` hornea las sombras y exporta el GLB. |
| `tools/` | `prints.mjs` dibuja la esfera, el bisel y los grabados; `maps.py` genera el relieve; `pack.mjs` comprime el modelo. |
| `src/story.js` | El guion: cámara, piezas, luz y cielo en función del scroll. Es el archivo para cambiar ritmos y encuadres. |
| `src/stage.js` | Escena, luces, polvo y calidad adaptable. |
| `src/watch.js` | Materiales, despiece, brazalete, agujas y engranajes. |

Las medidas del modelo están en milímetros. Para rehacerlo desde cero, con
Blender 5.3 en el PATH:

```
npm run model
npm run bake
npm run pack
```

## Pruebas

Con `npm run dev -- --port 5199` abierto:

```
node tools/check.mjs
node tools/modes.mjs
```

La primera usa la página como una persona (pulsadores, reto, órbita, despiece);
la segunda prueba movimiento reducido, sin WebGL, tableta, móvil tumbado y
fluidez en 4K.

## Créditos

- Mapas de la Luna: NASA Scientific Visualization Studio, CGI Moon Kit.
- Tipografías: Anybody y Hanken Grotesk, licencia SIL OFL.
- Hecho con Blender, Three.js, GSAP y Lenis.

Proyecto personal sin ánimo de lucro ni relación con OMEGA SA. Omega y
Speedmaster son marcas de su titular. No contiene fotografías de la marca.
