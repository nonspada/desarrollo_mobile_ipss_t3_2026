# API de Eventos (Supabase PostgREST)

Contrato del módulo remoto de **Eventos**. El cliente es [`src/events.ts`](../src/events.ts). Usa `fetch` nativo, acepta solo HTTPS y corta las peticiones a los 10 s. La tabla, sus restricciones y las políticas RLS están en [`supabase/events_schema.sql`](../supabase/events_schema.sql).

## Base y cabeceras

| Elemento | Valor |
|---|---|
| URL base | `${EXPO_PUBLIC_SUPABASE_URL}/rest/v1/events` |
| `apikey` | Publishable key (`sb_publishable_…`). Es pública: identifica al proyecto, no al usuario |
| `Authorization` | `Bearer <access token>` de **Supabase Auth** o de **Auth0** (vía Third-Party Auth). Sin token no hay acceso: `anon` no tiene permisos |
| `Content-Type` / `Accept` | `application/json` |
| `Prefer` | `return=representation` en POST, PATCH y DELETE, para que el servidor devuelva la fila afectada |

> [!IMPORTANT]
> El cliente **nunca envía `owner_id`**. La columna toma por defecto `auth.jwt()->>'sub'`, y RLS rechaza cualquier fila cuyo dueño no coincida con el token. Una fila de otro usuario se comporta como si no existiera: la respuesta llega vacía y la app muestra `NOT_FOUND`.

## Modelo `events`

| Campo | Tipo | Reglas (cliente y base de datos) |
|---|---|---|
| `id` | `uuid` | Lo genera el servidor (`gen_random_uuid()`) |
| `owner_id` | `text` | `sub` del JWT (uuid de Supabase o `auth0\|…`); no se puede modificar |
| `title` | `text` | Obligatorio, 1–120 caracteres, sin caracteres de control |
| `description` | `text` | ≤ 1000 caracteres (por defecto `''`) |
| `event_date` | `timestamptz` | Obligatorio, ISO 8601. La app lo elige con el selector nativo de fecha y hora (en web, `datetime-local`) en hora local y lo envía en UTC |
| `location` | `text` | ≤ 200 caracteres (por defecto `''`) |
| `latitude` / `longitude` | `double precision` | Opcionales. Van las dos o ninguna; rango ±90 / ±180; se rechaza `(0, 0)` |
| `image_url` | `text` | Opcional, debe empezar con `https://`, ≤ 2048 caracteres |
| `status` | `text` | `scheduled` (Programado) · `completed` (Realizado) · `cancelled` (Cancelado) |
| `created_at` | `timestamptz` | Lo fija el servidor y no se puede modificar |
| `updated_at` | `timestamptz` | Lo actualiza un trigger en cada cambio |

Hay un límite de **200 eventos por usuario**. Lo aplica un trigger y, al superarse, la respuesta es `400` con código `23514`.

## Endpoints

| Operación | Método y ruta | Cuerpo | Éxito |
|---|---|---|---|
| Listar | `GET /events?select=*&order=event_date.asc` | — | `200` con un arreglo, vacío si no hay eventos |
| Detalle | `GET /events?id=eq.<id>&select=*` | — | `200` con `[evento]`; si llega `[]`, la app lo trata como no encontrado |
| Crear | `POST /events?select=*` | Evento sin `id`, `owner_id` ni fechas de sistema | `201` con `[evento]` |
| Actualizar | `PATCH /events?id=eq.<id>&select=*` | Los mismos campos que al crear | `200` con `[evento]`; si llega `[]`, no existe o no es tuyo |
| Eliminar | `DELETE /events?id=eq.<id>&select=id` | — | `200` con `[{ "id": … }]`; si llega `[]`, no existe o no es tuyo |

El `id` se envía con `encodeURIComponent`, así que un valor como `x&owner_id=neq.yo` no puede agregar filtros a la consulta.

## Códigos de estado y errores

| HTTP | Causa típica | Código en la app | Mensaje al usuario |
|---|---|---|---|
| `200` / `201` | OK | — | "Evento creado." / "Evento actualizado." / "Evento eliminado." |
| `200` con `[]` | El id no existe o RLS lo oculta | `NOT_FOUND` | "El evento ya no existe o no te pertenece." |
| `400` (`23514`) | Se superó una restricción CHECK o la cuota | `EVENT_INVALID` / `EVENT_QUOTA_EXCEEDED` | "El servidor rechazó los datos…" / "Alcanzaste el máximo de 200 eventos…" |
| `401` | Token vencido, inválido o sin integración Auth0 | `UNAUTHORIZED` | "Tu sesión no es válida para el servidor…" |
| `403` (`42501`) | Falta el permiso o RLS rechazó la fila | `FORBIDDEN` | "No tienes permiso para esta operación." |
| `5xx` | Error del servidor | `SERVER_ERROR` | "No se pudo completar la operación." |
| — | Sin red, timeout o URL `http://` | `NETWORK` / `TIMEOUT` / `INSECURE_URL` | Mensaje correspondiente |

Antes de cualquier llamada, el cliente valida los datos (`validateEvent`). Si hay errores, no envía nada y el formulario los muestra campo por campo.

## Ejemplos con curl

```bash
export SUPABASE_URL="https://<ref>.supabase.co"
export SUPABASE_KEY="sb_publishable_..."     # nunca la secret / service_role
export TOKEN="<access token del usuario>"      # Supabase Auth o Auth0 (audience configurado)

# Listar
curl -s "$SUPABASE_URL/rest/v1/events?select=*&order=event_date.asc" \
  -H "apikey: $SUPABASE_KEY" -H "Authorization: Bearer $TOKEN"

# Crear
curl -s -X POST "$SUPABASE_URL/rest/v1/events?select=*" \
  -H "apikey: $SUPABASE_KEY" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -H "Prefer: return=representation" \
  -d '{"title":"Defensa examen","description":"Sala 3","event_date":"2026-12-24T20:30:00-03:00","location":"IPSS","status":"scheduled"}'

# Detalle
curl -s "$SUPABASE_URL/rest/v1/events?id=eq.<id>&select=*" \
  -H "apikey: $SUPABASE_KEY" -H "Authorization: Bearer $TOKEN"

# Actualizar
curl -s -X PATCH "$SUPABASE_URL/rest/v1/events?id=eq.<id>&select=*" \
  -H "apikey: $SUPABASE_KEY" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -H "Prefer: return=representation" \
  -d '{"title":"Defensa examen","description":"Sala 5","event_date":"2026-12-24T20:30:00-03:00","location":"IPSS","status":"completed"}'

# Eliminar
curl -s -X DELETE "$SUPABASE_URL/rest/v1/events?id=eq.<id>&select=id" \
  -H "apikey: $SUPABASE_KEY" -H "Authorization: Bearer $TOKEN" -H "Prefer: return=representation"

# Sin token (anon): debe fallar con 401 "permission denied"
curl -s "$SUPABASE_URL/rest/v1/events?select=*" -H "apikey: $SUPABASE_KEY"
```
