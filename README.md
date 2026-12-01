# RYS Eventos · Demo

Arma la música de tu evento según el municipio.

En vivo: https://slondono-dev.github.io/rys-demo/

## Parte más escuchada de cada canción

`npm run hot` busca el video de YouTube de cada canción del catálogo y el segundo donde empieza su parte más repetida (el mapa "lo más reproducido" de YouTube, igual que en RUDY). El resultado queda en `src/hot.json` y el botón "Video" del reproductor arranca ahí. Al agregar artistas o canciones, correrlo de nuevo: solo resuelve lo que falta (`--force` rehace todo). Si una canción no tiene ese mapa, arranca en el primer tercio.
