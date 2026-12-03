# RYS Eventos · Demo

Arma la música de tu evento según el municipio.

En vivo: https://slondono-dev.github.io/rys-demo/

## Parte más escuchada de cada canción

`npm run hot` busca el video de YouTube de cada canción del catálogo y el segundo donde empieza su parte más repetida (el mapa "lo más reproducido" de YouTube, igual que en RUDY). El resultado queda en `src/hot.json` y el botón "Video" del reproductor arranca ahí. Al agregar artistas o canciones, correrlo de nuevo: solo resuelve lo que falta (`--force` rehace todo). Si una canción no tiene ese mapa, arranca en el primer tercio.

## Letra que sigue la canción

El audio es un fragmento de 30 s y Apple no dice desde qué segundo es. `npm run lyrics` (requiere `pip install faster-whisper`) escucha cada fragmento con Whisper en local y lo compara con la letra de LRCLIB: si trae tiempos, busca el desfase; si no (o son de otra versión), alinea palabra por palabra y guarda en qué segundo empieza cada línea. Solo queda en `src/lyr.json` lo que coincide con claridad con lo que se oye; el resto muestra la letra completa sin resaltar líneas. Al agregar canciones, correrlo de nuevo: solo procesa las nuevas (`--retry` reintenta las que quedaron sin seguimiento, `--model medium` entiende mejor el canto, `--force` rehace todo).
