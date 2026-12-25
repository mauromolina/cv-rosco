# Rosco · JCV Awards

El rosco tipo pasapalabra de los Jóvenes de Cristo Viviente, con la estética de vidrio de los JCV Awards.
Se publica solo en cv-rosco.vercel.app desde `main`.

| Página | Para qué |
|---|---|
| `/` | El proyector (16:9). Es el "dueño" del juego: el reloj y el estado viven en esa compu. |
| `/conductor` | El celular (o segunda ventana) del que conduce: maneja el juego y ve la respuesta. |
| `/admin` | Panel de definiciones, con contraseña. |

## Teclas (en el proyector)

| Tecla | Qué hace |
|---|---|
| `1` / `2` / `3` | Correcta / Incorrecta / Pasapalabra |
| Espacio | Empezar o pausar |
| Borrar (⌫) | Deshacer la última respuesta |
| `Shift + Q` | Reiniciar el grupo |
| `G` | Mostrar / ocultar el ganador |
| `M` | Silenciar / activar el sonido |
| `F` | Pantalla completa |

Las reglas son las mismas del año pasado (`src/lib/juego.ts`). El ganador es el de más correctas; si empatan, el de menos incorrectas; después, el de más tiempo de sobra.

## La noche del evento

1. En la compu del proyector, entrá a `/admin` con la contraseña (así el juego puede bajar las definiciones nuevas) y después a `/`.
2. El rosco baja las definiciones activas y las guarda en esa compu: si se corta el Wi-Fi, sigue andando.
3. Conductor:
   - **Con Wi-Fi:** en el celular, `/conductor` y el código que aparece en Configuración (no se muestra en el proyector).
   - **Sin Wi-Fi (plan B):** en la misma compu, `/conductor` en otra **ventana** (no pestaña) y se conecta sola. El proyector tiene que quedar en una ventana visible para que el reloj no se frene.
   - Las teclas siguen andando siempre.
4. Antes de la segunda noche: Configuración → **Empezar noche nueva** (olvida qué definiciones ya salieron).

## Definiciones

- Se cargan en `/admin`: una por una o pegando renglones `letra · modo · definición · respuesta` (modo: `empieza` o `contiene`).
- Al empezar el rosco de cada grupo, para cada letra se elige al azar una definición activa que no haya salido esa noche. Si no hay, se usa la del archivo fijo `src/data/biblical-roscos.ts` (las del año pasado).
- Todo pasa por `obtenerDefiniciones()` en `src/lib/definiciones.ts`.

## Variables de entorno (Vercel → Settings → Environment Variables)

| Variable | Qué es |
|---|---|
| `JCV_DATABASE_URL` | La dirección de la base Postgres del proyecto Supabase `jcv-awards` (la misma de la votación). La tabla `rosco_definiciones` se crea sola. |
| `JCV_PANEL_CLAVE` | La contraseña del panel. |
| `NEXT_PUBLIC_SUPABASE_URL` | La URL del proyecto Supabase (para el celular del conductor). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | La clave pública ("anon") del proyecto Supabase. |
| `JCV_SECRETO` | Opcional. Si no está, se arma a partir de la contraseña del panel. |

Nunca subas estos valores al repo (los `.env*` ya están ignorados). Sin base, el juego funciona igual con el archivo fijo; sin las variables de Supabase, el conductor funciona solo en otra ventana de la misma compu.

## Colores y efectos

Todos en el primer bloque de `src/app/globals.css` (variables CSS). Con "reducir movimiento" activado en la compu, se apagan las animaciones.

## Sonidos

Se generan en el navegador (Web Audio): no hay archivos de audio ni licencias. Están en `src/lib/sonidos.ts`.

## Probar en la compu

```bash
npm run dev
```

Sin base configurada, el panel guarda lo que cargues en `.rosco-datos/prueba.json` (fuera de git) y la contraseña es `prueba`.
