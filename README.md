# RYS Eventos · Demo

Arma la música de tu evento según el municipio.

En vivo: https://slondono-dev.github.io/rys-demo/

## Parte más escuchada de cada canción

`npm run hot` busca el video de YouTube de cada canción del catálogo y el segundo donde empieza su parte más repetida (el mapa "lo más reproducido" de YouTube, igual que en RUDY). El resultado queda en `src/hot.json` y el botón "Video" del reproductor arranca ahí. Al agregar artistas o canciones, correrlo de nuevo: solo resuelve lo que falta (`--force` rehace todo). Si una canción no tiene ese mapa, arranca en el primer tercio.

## Letra que sigue la canción

El audio es un fragmento de 30 s y Apple no dice desde qué segundo es. `npm run lyrics` (requiere `pip install faster-whisper`) escucha cada fragmento con Whisper en local, lo compara con la letra con tiempos de LRCLIB y guarda en `src/lyr.json` el desfase solo si lo oído coincide con la letra. Las canciones que no pasan la validación muestran la letra completa, sin resaltar líneas. Al agregar canciones, correrlo de nuevo: solo procesa las nuevas (`--force` rehace todo).
