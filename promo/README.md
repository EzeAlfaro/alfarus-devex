# First Light · web inmersiva

Una sola página con scroll por escenas, armada sobre el guion del video. Al bajar, la cámara vuela por una sala 3D (piso de grilla dorada, portales, columnas de luz, niebla y reflejo), y las partículas viajan de una estación a la siguiente y cambian de forma en cada escena. Los grabados de Nano Banana cuelgan en el espacio detrás de las partículas. Tiene sonido generado en el navegador, modo película con subtítulos, inglés y español.

Cada escena tiene su color: las partículas, el piso, los portales y el resplandor del cielo cambian al pasar. La escena del port del juego es una costa de neón al atardecer, con palmeras, sol a rayas, skyline y mar de grilla, dibujada desde cero, sin nombres, logos, tipografías ni imágenes de ningún juego o estudio. Después de "It doesn't end there" vienen tres escenas de crisis, una por misión: el hash que se rompe (rojo), el asteroide (naranja, objetivo simulado) y los antibióticos (verde, datos simulados), cada una con su tarjeta y sus transacciones. El sonido es un zumbido de fondo con subidas suaves al cambiar de escena; no hay ruido de choque.

Todo lo que muestra de la cadena sale de `off-chain/deployment-preprod.json` del repo del commit 45164c7 (12 de diciembre de 2026): las tres misiones (crypto-break, asteroid-demo, antibiotic-demo) y sus tres corridas x402. Ningún hash está inventado.

## Archivos

- `index.html`, `style.css`, `app.js`: la página.
- `b2.js`: blake2b en JavaScript, para que el sello, la colisión y el hash del brief se calculen en el navegador del visitante.
- `vendor/`: Three.js r149 y Lenis 1.1.13, incluidos para no depender de un CDN.
- `img/`: imágenes de Nano Banana usadas como fondo.
- `clips/`: acá van las tomas de Flow / Veo. Ver `clips/README.md`.

## Antes de subirla

1. Botón final: en `app.js`, poné la dirección del dashboard en `FRONT_URL` (línea 10). Si queda vacío, el botón lleva a la carpeta `frontend` del repo con el texto "Run the dashboard".
2. Clips: copiá los MP4 a `clips/` con su nombre (`0a.mp4`, `1a.mp4`...). Los que falten se ven como un marco con el número de toma.
3. Es estática: se sube tal cual a Cloudflare Pages, GitHub Pages o cualquier hosting. No necesita build.

No la publiqué en ningún dominio público.

## Qué se verifica en vivo

- Afuera de la vista previa de Claude, la página consulta Koios preprod y muestra las confirmaciones de cada transacción. En la vista previa esa consulta está bloqueada y aparece el texto "Recorded on Cardano preprod", con todos los hashes igual linkeados a Cardanoscan.
- El sello, la colisión de 2 bytes, la colisión de 3 bytes del agente (b6215d), el hash del brief y los tres commitments de x402 se calculan siempre en el navegador.

## Cifras del guion que cambiaron

- x402 cobra 1 ADA por llamada, no 0.5: se subió por el mínimo de ADA por salida.
- 10.000 pagos en 15 minutos y las 256 cajas figuran como estimación de diseño.
- 105 tests on-chain (antes 104).
- antibiotic-demo usa datos simulados y la página lo marca así; el asteroide 2026-FL4 también es simulado.
- La calculadora de la comisión es aritmética sobre el 2.5 % de la demo, no una proyección.

## Música
- Archivo: `audio/score.mp3` (3,4 MB, 4 min 42 s, 96 kbps, loop con fundido de 8 s en la unión).
- Tema: "Infinite Perspective", de Kevin MacLeod (incompetech.com).
- Fuente: https://commons.wikimedia.org/wiki/File:Infinite_Perspective_(ISRC_USUAN1500024).mp3
- Licencia: Creative Commons Attribution 3.0 (CC BY 3.0), https://creativecommons.org/licenses/by/3.0/ — permite uso comercial y en concursos con crédito.
- Cambios: recorte de 0:15 a 5:05, normalizado y editado para loop.
- Crédito en la web: al pie de la última escena ("Music: “Infinite Perspective” by Kevin MacLeod (incompetech.com), licensed under CC BY 3.0, edited into a loop.").
- Arranca con el primer gesto del usuario (botón de mantener o el de sonido). Un solo elemento <audio>, sin síntesis en vivo.
