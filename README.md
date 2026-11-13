# Batopalooza · Bato cumple 24

App de la fiesta: onboarding por slides, de una a tres canciones por invitado (Spotify), tarjeta
de invitación con cuenta regresiva y galería de fotos.

Stack: Next.js 16 (App Router) · TypeScript · Tailwind v4 · Supabase (Postgres +
Storage + Auth) · Framer Motion · Spotify Web API.

## Correr en local

```bash
npm install
npm run dev
```

Abre http://localhost:3000

## Variables de entorno (`.env.local`)

| Variable | Qué es | Estado |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase | listo |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave pública (RLS la limita) | listo |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave secreta para el panel de admin | listo |
| `ADMIN_PASSWORD` | Contraseña de `/admin` | cámbiala |
| `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` | App de Spotify | listo |

Las mismas variables tienen que existir en Vercel (Settings → Environment
Variables). Sin `SUPABASE_SERVICE_ROLE_KEY` en producción, la etapa de la
canción y el panel de admin no funcionan.

La `service_role` se saca del dashboard:
Settings → API Keys → `service_role`.

## Base de datos

Proyecto Supabase: `batopalooza` (región `sa-east-1`).

Tablas: `guests`, `songs`, `photos`, `config`, `rate_limit_hits`. El trago de
cada invitado es la columna `guests.trago`.
Bucket de Storage: `fotos` (privado, máx 5 MB por archivo).

### Límites del plan gratuito

Importan porque la fiesta son ~150 invitados:

| | Free | Nuestro uso |
|---|---|---|
| Base de datos | 500 MB | de sobra (las filas son texto) |
| Storage | 1 GB | ~2.600 fotos a 400 KB |
| Egress | 5 GB/mes | por eso la grilla usa miniaturas |

El proyecto **se pausa tras una semana sin actividad**, y la cuenta está en el
tope de 2 proyectos activos. Conviene revisarlo antes de repartir la invitación.

### Cómo funciona la seguridad (RLS)

- `guests`: cada invitado solo lee y edita **su propia fila**.
- El autocompletado de "vengo con..." no lee la tabla: llama a la función
  `buscar_invitados(q)`, que devuelve **solo id, nombre y apodo**.
- La galería y la playlist también se leen por función (`galeria()`,
  `playlist_completa()`), y ambas exigen tener el onboarding completado.
- `config`: solo se leen las filas con `publico = true`. El refresh token de
  Spotify vive en una fila con `publico = false`, invisible desde el navegador.
- Storage: solo puedes subir a tu propia carpeta (`<user_id>/...`) y solo ves
  fotos si completaste el onboarding.

### Datos del evento

Están en la tabla `config`, no en el código. Se editan desde **`/admin/evento`**
y la app entera se actualiza sola. Esa página valida lo que escribes con el
mismo cálculo que usan la cuenta regresiva y el `.ics`, y te muestra arriba a
qué instante apunta la configuración actual: si te equivocas de zona horaria o
de fecha, lo ves ahí y no en la tarjeta de un invitado.

Ojo con la diferencia entre los dos campos de fecha: `evento_fecha_texto` es lo
que leen los invitados y puede ser vago ("20 o 21 de noviembre"), mientras que
`evento_fecha_iso` es la que mueve la cuenta regresiva y el calendario, y tiene
que ser una sola.

**Todo cerrado (2026-11-12): sábado 21 de noviembre de 2026, citación a las
18:00, en Avenida Vitacura 5070, depto 92.** Ojo: `config` se lee sin sesión
(la política solo pide `publico = true`), así que la dirección queda visible
para cualquiera que tenga la URL. Se decidió dejarla así.

| clave | valor actual |
|---|---|
| `evento_fecha_texto` | Sábado 21 de noviembre |
| `evento_fecha_iso` | 2026-11-21 |
| `evento_hora_inicio` / `evento_hora_fin` | 18:00 / 00:00 |
| `evento_lugar_nombre` / `evento_direccion` | Avenida Vitacura 5070 / Depto 92 |
| `evento_dress_code` | Sin dress code: ven como quieras |

## Empezar de cero

La base se vació por última vez el 12 de noviembre de 2026, junto con la
playlist de Spotify, para mandar el link definitivo con el cambio a tres
canciones. Los datos del evento en `config` se conservaron y la cuenta de
Spotify sigue conectada.

Para volver a dejarla limpia (borra **todo**, sin vuelta atrás):

```sql
delete from photos;
delete from songs;
delete from rate_limit_hits;
delete from guests;
delete from auth.users;
```

Eso no toca dos cosas que hay que limpiar aparte:

- **Los archivos del bucket `fotos`.** Borrar las filas de `photos` deja las
  imágenes huérfanas en Storage (pasó en el vaciado de septiembre). Se borran
  desde Storage en el dashboard, o con la API de Storage.
- **La playlist de Spotify:** las pistas se sacan con
  `DELETE /playlists/{id}/items`, o a mano desde la app de Spotify.

Ojo con crear invitados de prueba por la API de admin: nacen **sin
contraseña**, así que no pueden entrar con el flujo actual. Para probar,
regístrate como un invitado más desde `/?clave=…`.

## Auth

**Correo + una contraseña común para toda la fiesta.** No se envía ningún
correo. Al crearse el usuario, un trigger de Postgres crea su fila en `guests`.

### Por qué no hay magic link

Se intentó primero y no sirve. El servicio de correo integrado de Supabase
tiene dos límites: va a **2 mensajes por hora** y, sobre todo, **solo entrega a
direcciones que sean miembros del equipo del proyecto** — al resto les responde
`Email address not authorized`. Con ~150 invitados eso significa que no se le
puede mandar el enlace a ninguno. Para usar correo habría que contratar un SMTP
externo y verificar un dominio propio por DNS.

### Cómo funciona

El enlace que se reparte por WhatsApp lleva la contraseña:
`https://batopalooza.vercel.app/?clave=LACLAVE`. Así el invitado solo escribe
su correo.

Se sigue pidiendo el correo porque es su identidad: el mismo correo en otro
teléfono recupera su canción y sus fotos. Y porque así RLS, Storage y las
funciones de Postgres siguen apoyadas en `auth.uid()` sin cambiar nada.

**El precio:** cualquiera con la contraseña puede entrar como otro invitado
escribiendo su correo. Para un cumpleaños entre amigos es asumible.

### Una persona, una cuenta

El riesgo real no es que alguien entre de más: es que **la misma persona se
duplique**. Un correo escrito distinto en el computador que en el teléfono no
falla — crea un invitado nuevo, en blanco, mientras la canción y las fotos se
quedan en la otra cuenta. Ya pasó una vez, con un `gmail.con` en vez de
`gmail.com`.

Tres cosas lo evitan:

- **El correo se normaliza** antes de tocar Supabase (`src/lib/correo.ts`):
  minúsculas, sin espacios, y en los proveedores que lo permiten sin la
  etiqueta `+algo` ni —solo en Gmail— los puntos del usuario. Así
  `Bato.Vial+fiesta@Gmail.com` y `batovial@gmail.com` son la misma cuenta.
- **Nunca se crea una cuenta sin preguntar.** Primero `signInWithPassword`. Si
  Supabase responde `invalid_credentials` (que puede ser "no existe" o
  "contraseña mala", no los distingue), la app se detiene y muestra el correo
  escrito: *no hay ninguna cuenta con esto*. Recién ahí, y solo si el invitado
  confirma que es su primera vez, se llama a `signUp`. Si el dominio se parece
  a uno conocido, se ofrece la corrección de un toque.
- **El correo con el que entraste se ve en pantalla**, en la invitación y en la
  galería, con un botón de salir al lado. Es lo que permite darse cuenta antes
  de llenar de fotos la cuenta equivocada.

El correo que funcionó queda en el `localStorage` del navegador y viene
prellenado la próxima vez en ese dispositivo.

Lo que **no** cubre nada de esto: alguien que use a propósito dos correos
distintos. Eso solo se arregla a mano en la base, uniendo las dos filas de
`guests`.

### Configuración obligatoria en el dashboard

Authentication → Providers → Email → **desactivar "Confirm email"**. Sin eso,
`signUp` no devuelve sesión y nadie puede entrar. La app detecta el caso y lo
dice en pantalla en vez de quedarse en bucle.

Dos límites que conviene tener presentes:

- Los registros van a **30 por hora y por IP**. Si 150 personas se registran en
  la fiesta con el WiFi del local (una sola IP), solo pasan 30 por hora. Que se
  registren antes, desde sus datos móviles.
- Supabase rechaza dominios reservados (`.test`, `example.com`). Los correos
  normales (gmail, outlook, icloud) pasan sin problema.

## Spotify

**Búsqueda de los invitados:** Client Credentials del lado del servidor
(`/api/spotify/buscar`). El client secret nunca sale del servidor y el token se
cachea en memoria, renovándose 60 s antes de caducar.

**Playlist real:** el host entra una vez a `/admin/spotify` y conecta su cuenta
por OAuth. El refresh token queda en `config` con `publico = false`. Desde ahí,
cada canción que elige un invitado se agrega sola a la playlist.

Si la llamada a Spotify falla, **la canción se guarda igual en la base de datos**
y queda en cola (`agregada_a_playlist = false`). La cola se reintenta sola cada
vez que alguien elige canción, y a mano desde `/admin/spotify`. El invitado
nunca ve el error.

**De una a tres canciones por persona.** La etapa 6 guarda cada canción al
tocarla (sin avance optimista: el servidor puede rechazarla) y la muestra en
una lista con una equis para quitarla, que también la saca de la playlist. El
buscador desaparece al llegar a tres y "Continuar" aparece con la primera. El
tope de verdad es el trigger `limitar_canciones` de Postgres, por lo mismo que
el de los +1: bloquea la fila del invitado (`for update`) antes de contar, así
que dos pestañas agregando a la vez no pasan de tres. Se reconoce por el
`SQLSTATE` `BT002`. El número vive en dos sitios: la constante del trigger y
`MAX_CANCIONES` en `lib/tipos.ts`.

**Sin canciones repetidas:** una pista solo puede estar pedida por una persona
(índice único en `songs.spotify_track_id`). En el buscador, las que ya eligió
alguien salen apagadas y con el nombre de quien las pidió — se pueden escuchar,
pero no elegir. Si dos personas eligen la misma a la vez, la segunda recibe
"X se te adelantó con esa canción".

### La migración de la Web API (febrero 2026)

Spotify cambió endpoints para las apps en **Development Mode**, y la app ya está
adaptada. Si alguna vez vuelve a aparecer un `403 Forbidden` en una escritura,
es por aquí:

| Antes | Ahora |
|---|---|
| `POST /users/{id}/playlists` | `POST /me/playlists` |
| `POST /playlists/{id}/tracks` | `POST /playlists/{id}/items` |
| `DELETE /playlists/{id}/tracks` con `{tracks:[…]}` | `DELETE /playlists/{id}/items` con `{items:[…]}` |

Al listar el contenido de una playlist, cada elemento trae la pista en `item`,
no en `track`.

**Development Mode ahora exige que el dueño de la app tenga Spotify Premium.**
Si la suscripción caduca, la app deja de funcionar y las canciones se quedan en
la cola de reintento. Los invitados no necesitan Premium ni cuenta de Spotify:
solo el host autoriza.

Dos detalles que ya están resueltos:

- Spotify devuelve `preview_url: null` para apps nuevas. Cuando pasa, la app
  busca el preview de 30 s en iTunes por título + artista (`/api/preview`,
  con caché en memoria de 6 h).
- Spotify ya no acepta `http://localhost` como redirect URI. En local hay que
  entrar por **`http://127.0.0.1:3000`**, que la app arma sola.

Redirect URIs registrados en el dashboard de Spotify:

```
https://batopalooza.vercel.app/api/spotify/callback
http://127.0.0.1:3000/api/spotify/callback
```

## Quién es quién (etapas 3 y 4)

**De dónde nos conocemos (etapa 3).** Cuatro opciones y nada más: `colegio`,
`scout`, `universidad` y `otro`. Solo `otro` abre un campo de texto libre, que
se guarda en `como_nos_conocemos_otro`. La lista vive en tres sitios que tienen
que decir lo mismo — el tipo `ComoNosConocemos` y `ETIQUETAS_CONOCEMOS` en
`lib/tipos.ts`, `OPCIONES_VALIDAS` en `app/onboarding/acciones.ts` y el `check`
de la columna en Postgres. Cambiar la lista sin tocar el `check` hace que la
etapa falle al guardar.

**Los +1 (etapa 4).** No todos los que vienen son amigos de Bato: varios llegan
como pareja o como grupo de alguien invitado. Por eso la etapa pregunta quién
te invitó, con dos salidas:

- **Me invitó Bato** — `acompanante_de_id` y `acompanante_de_texto` quedan en
  `null`.
- **Soy el +1 de alguien** — busca a esa persona y se guarda el enlace real en
  `acompanante_de_id` (con FK a `guests`, y un `check` que impide que alguien
  sea su propio +1).

La búsqueda solo ve a quien **ya se registró**, así que escribir el nombre a
mano está siempre disponible, no solo cuando la búsqueda vuelve vacía: quien te
trae puede entrar después que tú, o llamarse igual que otro invitado. Ese caso
cae en `acompanante_de_texto` como texto suelto.

Varias personas pueden ser el +1 de la misma — es exactamente el caso del amigo
que llega con su grupo. La tarjeta de la etapa 7 muestra "+1 de Fulano" bajo el
nombre, para que quien no conoce a Bato vea de quién cuelga su entrada.

**Tope de cinco +1 por persona.** Para que nadie llegue con medio curso, el
trigger `limitar_acompanantes` de Postgres rechaza el sexto. Está en la base y
no en el servidor porque es el único lugar donde el límite es real: dos +1 que
guardan a la vez leerían ambos "van cuatro" y pasarían los dos, así que el
trigger bloquea la fila del anfitrión (`for update`) antes de contar. Se
reconoce por el `SQLSTATE` `BT001`, que `acciones.ts` traduce al mensaje que ve
el invitado.

El número vive en dos sitios que tienen que decir lo mismo: la constante del
trigger y `MAX_ACOMPANANTES` en `lib/tipos.ts`, que es de donde sale el texto
de la pantalla. Para que casi nadie llegue a chocar con el error,
`buscar_invitados` devuelve además cuántos +1 lleva cada resultado y la etapa
apaga a quien ya está lleno. Sigue apareciendo en la lista, apagado y con el
motivo: si desapareciera, el invitado pensaría que esa persona no se registró y
la escribiría a mano.

Esa es justamente la fuga: el tope solo cuenta los +1 **enlazados**
(`acompanante_de_id`). Quien escribe el nombre a mano cae en
`acompanante_de_texto`, que es texto suelto y no se puede contar de forma
fiable, así que ahí no hay límite. Es el precio de dejar la salida a mano
abierta; si alguna vez importa, se ve en el recuento final, no aquí.

## El trago (etapa 5)

Antes de las canciones, cada invitado puede elegir **un** trago (opcional, con
"Saltar"). La idea es la vaquita: quien elige Piscola ve que Martín y Cata
también la quieren, y se ponen de acuerdo en el grupo de WhatsApp para traer
el pisco, el hielo y la bebida. La app no guarda teléfonos.

**La lista es cerrada**: 18 tragos en `src/lib/tragos.ts`, cada uno con nombre,
descripción e ilustración. Con texto libre, "piscola" y "pisco con coca" serían
dos grupos y nadie se encontraría. El buscador ignora mayúsculas, tildes y
signos ("pina" encuentra la Piña Colada) y busca también en la descripción.
Igual que "de dónde nos conocemos", la lista vive en **tres sitios**: `TRAGOS`,
la validación de `guardarTrago` (que lee ese arreglo) y el check
`guests_trago_check` de Postgres. Agregar uno sin tocar el check revienta al
guardar.

**Las ilustraciones son SVG** (`components/ui/icono-trago.tsx`), no fotos: cada
trago es vaso + color + adornos, así que pesan nada y no tienen derechos de
nadie.

**Quién eligió qué** lo lee el servidor con service_role
(`lib/tragos-servidor.ts`), porque RLS solo deja ver la fila propia. Devuelve
solo el nombre visible, nunca el correo, y no exige el onboarding completo:
quien está eligiendo es justamente quien necesita ver quién más quiere lo
mismo. El trago se guarda aparte de `guardar_etapa`, filtrando por el id de
quien llama, porque también se cambia desde la galería, donde no hay etapa que
avanzar.

## Por qué la app se siente rápida

Tres decisiones, todas por el mismo motivo: entre tocar algo y ver la pantalla
siguiente no debería haber una ida y vuelta a la red, y menos desde un teléfono
en una fiesta.

**Las funciones corren en São Paulo.** `vercel.json` fija `regions: ["gru1"]`.
Sin eso, Vercel las pone en `iad1` (Washington) y cada consulta a Supabase
—que está en `sa-east-1`, São Paulo— cruza el continente y vuelve. Se veía en
la cabecera `x-vercel-id: gru1::iad1`: el request entraba por São Paulo y se
ejecutaba en Washington. Si algún día se mueve la base de región, este archivo
se mueve con ella.

**La identidad se lee del token, no del servidor de Auth.** `lib/jwt.ts` usa
`getClaims()` y no `getUser()`. El proyecto firma los JWT con claves
asimétricas (ES256), así que la firma se verifica localmente con WebCrypto:
medido desde Chile, 82 ms contra 0,5 ms. Pasa dos veces por etapa —el proxy
corre en cada request, y la server action otra vez— y también en cada tecla del
buscador de canciones. Sigue siendo seguro: se valida la firma y un token
manipulado se rechaza; no se confía en la cookie.

**Guardar una etapa es una sola consulta.** La función `guardar_etapa(jsonb,
int)` hace el `greatest(etapa_actual, ...)` dentro de Postgres, en vez de leer
la etapa actual y después escribir. Los cambios van en `jsonb` porque cada
etapa toca columnas distintas, y distingue "la clave no viene" de "la clave
viene en null" — que es como se borra un apodo o un acompañante.

Encima de eso, las etapas 1 a 5 **avanzan antes de guardar**: la diapositiva se
mueve al instante y el guardado corre por detrás. Si falla, el motor vuelve a
la etapa con lo escrito intacto y el error a la vista. La etapa de la canción
no lo hace a propósito: ahí el servidor puede rechazar la pista porque otra
persona se adelantó, y no se puede decir "listo" antes de saberlo.

## La invitación (etapa 7)

Al terminar la etapa de la canción, el invitado llega a su tarjeta: un ticket
animado con su nombre, un código de pase (los primeros cuatro caracteres de su
`id`), la fecha, el lugar, el dress code y la canción que pidió, con su preview.
Debajo corre una cuenta regresiva en vivo.

Es una tarjeta en pantalla, no un archivo: no se descarga como imagen. Lo que sí
se descarga es el evento para el calendario, en `/api/calendario` (formato
`.ics`, con recordatorio 3 horas antes). La ruta exige sesión iniciada — el lugar
de la fiesta no se le reparte a cualquiera que pase por la URL.

Fecha, hora y zona horaria salen de `config` como texto suelto, así que
`src/lib/fechas.ts` los convierte a un instante absoluto. Ese instante es el que
usan tanto la cuenta regresiva como el `.ics`, para que la tarjeta y el
calendario del teléfono nunca digan horas distintas. Como la fiesta termina a las
04:00, el fin del evento cae al día siguiente del inicio.

Llegar a esta etapa es lo que marca al invitado como `completado`, y eso es lo
que le abre la galería. Se marca solo al mostrarse la tarjeta; si falla, se
reintenta la próxima vez que la abra.

**Es la única etapa sin barra de progreso.** Un "7/7" lleno no informa nada
cuando el onboarding ya terminó, y la flecha de volver era una salida genérica
para algo muy concreto: cambiar la canción. En su lugar, arriba van las dos
salidas de verdad — "La playlist" (abre Spotify, con la flechita de enlace
externo) y "La galería" — como dos botones del mismo peso que se reparten el
ancho, y abajo queda un solo botón principal, el del calendario. La edición de
las canciones es ahora un "Cambiarla(s)" pegado a la lista misma, que devuelve
a la etapa 6; desde ahí se vuelve con "Continuar", que no reescribe nada.

Esta pantalla es también la de vuelta, no solo la de llegada: el "Mi invitación"
de la galería apunta aquí, así que la navegación de arriba se usa más de lo que
parece.

La barra no se desmonta de golpe sino que se colapsa: cuando `etapa` pasa a 7 la
etapa 6 todavía se está yendo, y quitarla en seco le haría pegar un salto hacia
arriba a mitad de la transición.

Quedan sin puerta directa el nombre, el apodo y el +1: se siguen pudiendo editar
entrando a la canción y volviendo con la flecha desde la etapa 6, pero ya no se
anuncian aquí. Fue a propósito — de todo eso, lo único que la gente cambia de
verdad dos meses antes es la canción.

## La galería

`/galeria` es donde aterriza el invitado una vez terminado el onboarding. Tiene
tres pestañas:

- **Fotos** — grilla de todas, con filtros por quién las subió (`fotografos()`)
  y "cargar más" de 30 en 30. Al tocar una se abre a pantalla completa, con
  flechas en escritorio y swipe en el teléfono.
- **Playlist** — todas las canciones con el nombre de quien pidió cada una, con
  preview escuchable y la tuya marcada.
- **Tragos** — quién toma qué, agrupado por trago y con los más pedidos arriba.
  Desde aquí se cambia o se quita el propio (ver "El trago").

**De cada foto se suben dos archivos**, ambos generados en el navegador: la
grande (máximo 1600 px) para el visor, y una miniatura (480 px) que es la que
pinta la grilla. Sin la miniatura, la grilla se descargaba el original de
~400 KB para mostrarlo a 120 px, y con 150 invitados eso agota los 5 GB de
egress del plan gratuito en una sola noche.

Las dos salen en **WebP**, que pesa alrededor de un cuarto menos que JPEG a la
misma calidad percibida. Un navegador que no sabe codificar WebP devuelve un
PNG en vez de fallar, y un PNG de una foto pesa mucho más que el JPEG que
queríamos evitar, así que se pregunta antes con un lienzo de 1×1 y se cae a
JPEG cuando corresponde.

La miniatura tiene además un **tope duro de 30 KB**: se prueba con calidad 0.72
y se baja a 0.6 y 0.5 solo si no cabe. Con calidad fija, una foto con mucho
detalle se disparaba a 60 KB. La grande no tiene tope — ahí manda la calidad.

Dos salvaguardas para no degradar de más: si la foto ya cabe en 1600 px y pesa
menos de 400 KB no se recomprime, y si recomprimir no baja el peso se sube el
original tal cual.

La miniatura es opcional: si el navegador no sabe decodificar el archivo (HEIC
fuera de Safari) se sube solo el original, `photos.thumb_path` queda en `null`
y la grilla cae al original. La orientación EXIF se respeta, así que las
verticales no quedan acostadas.

### Por qué las firmas se cachean

El bucket es privado, así que las imágenes se sirven con **URLs firmadas** que
duran 4 horas. Sin firma, Storage responde 400.

El problema es que `createSignedUrls` devuelve **un token nuevo en cada
llamada**, y para el navegador una URL distinta es una imagen distinta: cada
refresco de `/galeria` se volvía a bajar las mismas miniaturas. El egress
crecía con las visitas, no con las fotos.

`src/lib/firmas.ts` guarda cada firma en memoria mientras siga viva (con media
hora de margen, para no repartir una a punto de caducar), así todo el mundo
recibe la misma URL y la caché del navegador acierta. Las fotos se suben además
con `cacheControl` alineado a esas 4 horas: los archivos son inmutables, nunca
se sobrescriben.

No cambia quién ve qué: `galeria()` ya le muestra todas las fotos a cualquier
invitado con el onboarding completo.

La subida va directo del navegador a Storage (no pasa por el servidor) y las dos
escrituras las cubre RLS: solo puedes escribir en tu carpeta `<user_id>/…` y solo
si tienes el onboarding completo.

**Se sube todo y no se borra nada.** La app no tiene botón de borrar ni panel de
moderación: ni el que subió una foto ni el admin pueden quitarla desde la web.
La columna `photos.aprobada` existe y `galeria()` la filtra, pero nada la pone en
`false`. Si alguna vez hay que sacar una foto, es a mano desde el dashboard de
Supabase (la fila en `photos` y el archivo en el bucket).

## Admin

`/admin` pide la contraseña de `ADMIN_PASSWORD`. La cookie guarda un HMAC de la
contraseña, no la contraseña, y se compara en tiempo constante.

- **`/admin/evento`** — fecha, hora, lugar, dirección, zona horaria y dress code.
- **`/admin/spotify`** — conectar la cuenta, crear la playlist y reintentar la cola.

Siguen sin hacerse la lista de invitados y el árbol de acompañantes.

## Estructura

```
src/
  app/
    page.tsx              landing + login (etapa 0)
    auth/salir            cerrar sesión
    onboarding/
      page.tsx            carga la sesión y monta el motor
      acciones.ts         server actions: guarda cada etapa en la DB
    admin/evento/         editor de los datos del evento
    api/invitados/buscar  autocompletado (con rate limit)
    api/calendario        .ics del evento (pide sesión)
    galeria/
      page.tsx            carga fotos, fotógrafos y playlist
      acciones.ts         paginación y refresco de la grilla
  components/
    onboarding/
      motor.tsx           máquina de slides + transiciones
      barra-progreso.tsx  progreso y botón atrás
      marco-slide.tsx     estructura común de cada etapa
      etapa-*.tsx         una por etapa
    galeria/
      vista-galeria.tsx   las dos pestañas y su estado
      subir-fotos.tsx     reduce y sube al bucket
      grilla-fotos.tsx    grilla, filtros y "cargar más"
      visor-foto.tsx      pantalla completa con swipe
      lista-playlist.tsx  la playlist con quién pidió cada una
      lista-tragos.tsx    quién toma qué, y cambiar el propio
    ui/
      selector-trago.tsx  lista de tragos con buscador (etapa y galería)
      icono-trago.tsx     ilustración SVG de cada trago
  lib/
    supabase/             clientes navegador / servidor / admin
    jwt.ts                identidad desde el token, sin ir al servidor
    sesion.ts             sesión + fila de guests
    evento.ts             datos del evento desde config
    fechas.ts             config (texto) → instante absoluto
    ics.ts                armado del archivo de calendario
    galeria.ts            lectura de fotos + URLs firmadas
    imagen.ts             reducción de fotos en el navegador
    tragos.ts             la lista cerrada de tragos y su buscador
    tragos-servidor.ts    quién eligió qué (service_role)
  proxy.ts                refresco de sesión y rutas privadas
```
