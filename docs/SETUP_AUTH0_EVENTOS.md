# Configuración de Auth0, Eventos y MD3

Guía para dejar funcionando el inicio de sesión con Auth0, los eventos y la versión web. Los pasos de Supabase para tareas siguen en el [README](../README.md#puesta-en-marcha) y se hacen antes que estos.

## 1. Cómo encaja Auth0 con lo existente

```mermaid
sequenceDiagram
    participant App
    participant Auth0 as Auth0 (Universal Login)
    participant SB as Supabase (PostgREST + RLS)
    App->>Auth0: /authorize (code + PKCE S256, audience, offline_access)
    Auth0-->>App: redirect con ?code
    App->>Auth0: /oauth/token (code + code_verifier)
    Auth0-->>App: access_token (JWT RS256, role=authenticated) + refresh_token + id_token
    App->>SB: /rest/v1/events — Authorization: Bearer access_token
    SB->>SB: verifica la firma con el JWKS de Auth0 (Third-Party Auth)
    SB->>SB: RLS: owner_id = auth.jwt()->>'sub'
```

- **Coexistencia**: El login con correo de Supabase es la acción principal (botón "Entrar", filled) y "Continuar con Auth0" va debajo como alternativa (outlined), para mantener un solo botón de máximo énfasis según MD3. Las dos sesiones usan el mismo formato en `expo-secure-store`, con un campo `provider`. `getAccessToken()` renueva el token con el proveedor que corresponde y `logout()` cierra la sesión en el proveedor correcto.
- **Tokens**: el access, refresh e ID token se guardan solo en SecureStore (Keychain o Keystore). El refresh token se rota en cada uso. Si Auth0 lo rechaza (`invalid_grant`), la sesión se borra. Si falla por falta de red, la sesión se mantiene y la sincronización se reintenta después.
- **Cancelar o errores**: si el usuario cierra el navegador, la app muestra "Inicio de sesión cancelado.". Para `access_denied` muestra "Auth0 rechazó el acceso a la cuenta.". Cada error se anuncia al lector de pantalla con una región *live*.
- **Cerrar sesión**: revoca el refresh token (`/oauth/revoke`) y borra la sesión local. En la web, además, redirige a `/v2/logout` para borrar la cookie de Universal Login. En el móvil no se abre el navegador: en Android la pestaña de Auth0 podía quedar en "Found. Redirecting…" sin volver a la app. En su lugar, cada inicio de sesión envía `prompt=login`, así que Auth0 siempre pide credenciales.
- **Navegador del teléfono**: el login se abre en el navegador predeterminado. Probado con Firefox en Android: funciona porque la vuelta a la app siempre ocurre después de enviar el formulario. Si el navegador queda en "Found. Redirecting to exp://…", hay que activar en Firefox **Ajustes → Abrir enlaces en aplicaciones** ("Siempre" o "Preguntar").

## 2. Auth0 Dashboard

1. **Applications → Create Application → Native**. Copiar el **Domain** y el **Client ID**. Una app nativa no usa *Client Secret*.
2. En **Settings → Application URIs**, agregar las URLs de la tabla siguiente.

   | Campo | Valor |
   |---|---|
   | Allowed Callback URLs | `exp://<IP-LAN>:8081/--/auth, mytodos://auth` |
   | Allowed Logout URLs | `exp://<IP-LAN>:8081/--/auth, mytodos://auth` |

   `<IP-LAN>` es la dirección que muestra `yarn expo start` (por ejemplo `exp://192.168.1.20:8081`). Si la IP cambia, hay que actualizarla en Auth0. `mytodos://auth` usa el esquema `"scheme": "mytodos"` de `app.json` y sirve para builds de desarrollo o de tienda.
3. En **Settings → Refresh Token Rotation**, activar **Rotation**. En **Advanced Settings → Grant Types**, dejar **Authorization Code** y **Refresh Token**.
4. En **APIs → Create API**, usar el identificador `https://mytodos-api` (es el `AUDIENCE`) con firma **RS256**, y activar **Allow Offline Access**. Sin *audience*, Auth0 entrega un access token opaco que Supabase no puede verificar.
5. En **Actions → Library → Create Action → Login / Post Login**, pegar el código siguiente. Luego **Deploy** y arrastrarlo al flujo en **Actions → Triggers → post-login**.

   ```js
   // Supabase asigna el rol de Postgres según el claim "role" del JWT.
   exports.onExecutePostLogin = async (event, api) => {
     api.accessToken.setCustomClaim('role', 'authenticated');
   };
   ```

### 2.1 Auth0 en Expo Web (aplicación SPA)

En el navegador, la app canjea el código por el token con JavaScript, así que Auth0 tiene que permitir el origen de la página (*Allowed Web Origins* y *CORS*). Esos campos están en las aplicaciones de tipo **Single Page Application**, no en la Native que usa el teléfono. Por eso la web usa su propia aplicación:

1. **Applications → Applications → Create Application** → nombre `MyTodos Web` → tipo **Single Page Web Applications** → **Create**.
2. En **Settings → Application URIs**:

   | Campo | Valor |
   |---|---|
   | Allowed Callback URLs | `http://localhost:8081/auth` |
   | Allowed Logout URLs | `http://localhost:8081/auth` |
   | Allowed Web Origins | `http://localhost:8081` |
   | Allowed Origins (CORS) | `http://localhost:8081` |

   Guardar con **Save Changes**.
3. En **Settings → Refresh Token Rotation**, dejar **Rotation** activado (viene así en las SPA nuevas).
4. **Applications → APIs → `https://mytodos-api-v2` → Application Access**: autorizar **MyTodos Web** para *User Access*. Sin esto, Auth0 responde "Client … is not authorized to access resource server".
5. Copiar el **Client ID** de *MyTodos Web* en `.env`:
   ```bash
   EXPO_PUBLIC_AUTH0_WEB_CLIENT_ID=<Client ID de MyTodos Web>
   ```
   y reiniciar con `yarn web` (las variables `EXPO_PUBLIC_*` se leen al arrancar).

No hay que tocar nada más. La Action de *Post Login* corre para todas las aplicaciones del tenant y Supabase confía en los tokens del tenant, no de una aplicación en particular. Si `EXPO_PUBLIC_AUTH0_WEB_CLIENT_ID` queda vacío, la web usa el Client ID de la app Native.

- El login se abre en una **ventana emergente** que vuelve a `/auth` y se cierra sola (`WebBrowser.maybeCompleteAuthSession()`), así que el navegador debe permitir las ventanas emergentes de `localhost`.
- Cerrar sesión en la web redirige la página a `/v2/logout`, que borra la sesión de Auth0 y vuelve a la pantalla de login.
- Si Expo usa otro puerto (por ejemplo `8082`) o se publica en otro dominio, hay que registrar ese origen exacto, con HTTPS fuera de `localhost`.
- En web no hay keystore: la sesión queda en `sessionStorage` (se borra al cerrar la pestaña) y la clave AES en `localStorage`, junto a las tareas. Ver el riesgo residual 10 en [`SECURITY_AUDIT.md`](../SECURITY_AUDIT.md).

## 3. Supabase

1. En **Authentication → Sign In / Providers → Third-Party Auth → Add provider → Auth0**, indicar el tenant (y la región, si corresponde). Desde ese momento Supabase acepta los JWT firmados por ese tenant.
2. En el **SQL Editor**, ejecutar en este orden:
   1. [`supabase/schema.sql`](../supabase/schema.sql), si aún no se ejecutó.
   2. [`supabase/auth0_migration.sql`](../supabase/auth0_migration.sql). Cambia `tasks.owner_id` a `text` y reescribe sus políticas con `auth.jwt()->>'sub'`, para que los usuarios de Auth0 también puedan sincronizar tareas.
   3. [`supabase/events_schema.sql`](../supabase/events_schema.sql). Crea la tabla `events` con sus restricciones, índices, el trigger de `updated_at`, el límite de 200 eventos y las políticas RLS.

   Los tres scripts se pueden volver a ejecutar sin problemas.

> [!WARNING]
> No existe ninguna política de desarrollo abierta: `anon` no tiene permisos sobre `events` ni sobre `tasks`. Si Auth0 no está integrado en Supabase, los usuarios de Auth0 pueden iniciar sesión, pero el servidor responde `401` y la app muestra "Tu sesión no es válida para el servidor".

## 4. Variables de entorno (`.env`)

| Variable | Ejemplo | Uso |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` | Sin `/rest/v1` |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | `sb_publishable_…` | Publishable key; nunca `sb_secret_…` ni `service_role` |
| `EXPO_PUBLIC_IMPORT_URL` | JSONPlaceholder | Importación de tareas |
| `EXPO_PUBLIC_AUTH0_DOMAIN` | `mi-tenant.us.auth0.com` | Sin `https://` |
| `EXPO_PUBLIC_AUTH0_CLIENT_ID` | `abc123…` | Client ID de la app Native |
| `EXPO_PUBLIC_AUTH0_AUDIENCE` | `https://mytodos-api` | Opcional para el login, obligatorio para hablar con Supabase |

Después de editar `.env`, iniciar con `yarn expo start -c` para que Expo vuelva a leer los valores.

## 5. Checklist de Material Design 3 y accesibilidad

| Criterio | Cómo se cumple | Verificación |
|---|---|---|
| Tokens MD3 centralizados | `src/theme.ts`: roles de color, escala tipográfica, formas, espaciado y elevación tonal | Revisión de código |
| Componentes compartidos | `src/ui.tsx`: `Button` (filled/tonal/outlined/text/danger), `TextField`, `StatusMessage`, `SegmentedButtons` | Revisión de código |
| Áreas táctiles ≥ 48×48 dp | `TOUCH_TARGET = 48` en botones, segmentos, íconos y tarjetas | `a11y.test.tsx` |
| Contraste WCAG AA | 4.5:1 para texto y 3:1 para bordes y componentes, calculado para cada par de colores usado | `a11y.test.tsx` |
| Tipografía legible | Atkinson Hyperlegible (cuerpo y títulos) y su variante mono para datos (coordenadas, horas); escala MD3 con una fuente por peso | Revisar las tarjetas de tareas y eventos |
| Roles, etiquetas y pistas | `accessibilityRole` (`button`, `tab`, `radio`, `header`, `alert`), etiquetas en español que incluyen el nombre del elemento ("Eliminar evento Demo") | `EventsScreen.test.tsx`, `a11y.test.tsx` |
| Estados | `disabled`, `busy`, `selected` (pestañas) y `checked` (estado del evento) | Tests de estado |
| Regiones *live* | Errores de validación y de red (`assertive`); confirmaciones CRUD y contadores (`polite`) | `a11y.test.tsx`, `EventsScreen.test.tsx` |
| Orden de foco | Pantallas en una sola columna; la etiqueta visible va antes del campo; cada dato del detalle se lee como "etiqueta: valor" | TalkBack/VoiceOver manual |
| Escalado de fuente | `allowFontScaling` por defecto, sin alturas fijas en el texto, filas con `flexWrap`, login y formularios con `ScrollView` | Ajustes → tamaño de fuente máximo |

## 6. Pruebas manuales

1. **Login Auth0**: "Continuar con Auth0" → Universal Login → volver a la app en "Mis Tareas".
2. **Cancelar**: cerrar el navegador de Auth0 → "Inicio de sesión cancelado.", sin sesión.
3. **Persistencia**: cerrar la app por completo y abrirla → sigue la sesión.
4. **Logout**: "Cerrar sesión" → se abre y se cierra el navegador → el siguiente login pide credenciales.
5. **Eventos**: pestaña "Eventos" → estado vacío → "+ Nuevo evento" → enviar vacío (aparecen y se anuncian los errores) → crear → detalle → editar el estado → eliminar con confirmación.
6. **Pull-to-refresh**: crear un evento con curl (ver [`EVENTS_API.md`](EVENTS_API.md)) y deslizar hacia abajo → aparece.
7. **Sin red**: modo avión → "Reintentar" muestra "Sin conexión con el servidor.".
8. **Aislamiento**: entrar con otra cuenta (de Auth0 o con correo) → no ve los eventos ni las tareas de la primera.
9. **Tareas con Auth0**: crear una tarea y "☁️ Sincronizar" → `☁️ sincronizada` (requiere `auth0_migration.sql`).
10. **Accesibilidad**: con TalkBack o VoiceOver, recorrer el login y los eventos. Cada control se anuncia con su nombre, su rol y su estado.
11. **Expo Web**: `yarn web` → login con Auth0 (ventana emergente) → pestaña "Eventos" → crear, editar y eliminar (la confirmación es un diálogo del navegador). En 1440 px el contenido queda centrado en 720 px; en 375 px (DevTools, modo móvil) no hay texto cortado ni scroll horizontal. Navegar con Tab: el foco sigue el orden visual.
