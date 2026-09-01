# Batopalooza · Bato cumple 24

App de la fiesta: onboarding por slides, canción por invitado (Spotify), invitación
descargable y galería de fotos.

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
| `SUPABASE_SERVICE_ROLE_KEY` | Clave secreta para el panel de admin | **pendiente** |
| `NEXT_PUBLIC_SITE_URL` | URL del sitio | listo |
| `ADMIN_PASSWORD` | Contraseña de `/admin` | cámbiala |
| `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` | App de Spotify | pendiente (etapa 3) |

La `service_role` se saca del dashboard:
Settings → API Keys → `service_role`.

## Base de datos

Proyecto Supabase: `batopalooza` (región `sa-east-1`).

Tablas: `guests`, `songs`, `photos`, `config`, `rate_limit_hits`.
Bucket de Storage: `fotos` (privado, máx 5 MB por archivo).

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

Están en la tabla `config`, no en el código. Cuando se confirme el local o la
fecha se editan desde `/admin` (etapa 6) y la app entera se actualiza sola:

| clave | valor actual |
|---|---|
| `evento_fecha_texto` | 20 o 21 de noviembre · por confirmar |
| `evento_fecha_iso` | 2026-11-21 |
| `evento_hora_inicio` / `evento_hora_fin` | 22:00 / 04:00 |
| `evento_lugar_nombre` / `evento_direccion` | TBA / Por confirmar |
| `evento_dress_code` | Sin dress code: ven como quieras |

## Invitados de prueba

En la DB hay dos invitados falsos para probar el autocompletado:
`prueba-a@batopalooza.test` (Anita) y `prueba-b@batopalooza.test` (Benja).
Hay que borrarlos antes de la fiesta:

```sql
delete from auth.users where email like '%@batopalooza.test';
```

## Auth

Magic link, sin contraseñas. Al crearse el usuario, un trigger de Postgres crea
automáticamente su fila en `guests`.

El enlace del correo aterriza en `/auth/callback` (flujo PKCE) y **debe abrirse
en el mismo navegador** que lo pidió.

Para que también funcione abriéndolo en otro dispositivo, en el dashboard →
Authentication → Email Templates → Magic Link, reemplaza el cuerpo por:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=magiclink">
  Entrar a la fiesta
</a>
```

La ruta `/auth/confirm` ya está implementada.

### Antes de desplegar

En Authentication → URL Configuration hay que agregar la URL de Vercel como
Site URL y a la lista de Redirect URLs (`https://.../auth/callback`).

## Estructura

```
src/
  app/
    page.tsx              landing + login (etapa 0)
    auth/callback         canje del magic link (PKCE)
    auth/confirm          canje alternativo (token_hash, multi-dispositivo)
    auth/salir            cerrar sesión
    onboarding/
      page.tsx            carga la sesión y monta el motor
      acciones.ts         server actions: guarda cada etapa en la DB
    api/invitados/buscar  autocompletado (con rate limit)
    galeria/              galería + playlist (etapa 5)
  components/
    onboarding/
      motor.tsx           máquina de slides + transiciones
      barra-progreso.tsx  progreso y botón atrás
      marco-slide.tsx     estructura común de cada etapa
      etapa-*.tsx         una por etapa
  lib/
    supabase/             clientes navegador / servidor / admin
    sesion.ts             sesión + fila de guests
    evento.ts             datos del evento desde config
  proxy.ts                refresco de sesión y rutas privadas
```
