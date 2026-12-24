# Auditoría de seguridad y pentest

**Proyecto:** MyToDos (`desarrollo_mobile_ipss_t3_2026`) · **Fecha:** 2026-12-11 (actualizada el 2026-12-23)
**Alcance:** dependencias npm, permisos nativos, exposición de secretos, almacenamiento local, comunicación con APIs y autenticación.

## 1. Resumen ejecutivo

| Área | Versión inicial (solo local) | Estado actual |
|---|---|---|
| Autenticación | Local, hash SHA-256 de un solo paso guardado en AsyncStorage | Supabase Auth (JWT + refresh token), sin contraseñas en el dispositivo |
| Sesión | `userId` en SecureStore | Tokens en SecureStore (Keychain / Android Keystore), refresco automático y cierre forzado si expira |
| Datos locales | Tareas en JSON plano en AsyncStorage | Tareas cifradas con AES-256-GCM, una clave por usuario guardada en SecureStore |
| Red | Sin red | Solo HTTPS (`assertHttps`), timeout de 10 s, errores tipados |
| Entradas | Solo `trim()` | Se quitan caracteres de control, longitud limitada (`maxLength` y `sanitizeText`), email validado |
| Aislamiento en servidor | — | RLS en Supabase (`supabase/schema.sql`): cada usuario solo ve sus filas |
| Permisos | Cámara y ubicación | Se agrega galería; micrófono y overlay bloqueados; `allowBackup=false` |
| Dependencias | Sin auditar | 41 → 30 avisos; los que quedan son de herramientas de build/test (ver §2) |

**Auth0 y eventos (2026-12-17):** se agrega Auth0 (OIDC, Authorization Code + PKCE) junto a Supabase Auth y un CRUD remoto de eventos. Supabase verifica los JWT de Auth0 con **Third-Party Auth** (JWKS del tenant) y RLS compara `owner_id` con `auth.jwt()->>'sub'`. No hay ninguna política abierta de desarrollo: `anon` no tiene permisos sobre `events` ni sobre `tasks`. Ver P14–P18 y los riesgos 7–9. La app también corre en **Expo Web**; allí la sesión queda en `sessionStorage` y la clave AES en `localStorage` (riesgo 10).

## 2. Auditoría de dependencias (`yarn npm audit --all --recursive`)

> El proyecto usa Yarn 4, así que se ejecutó `yarn npm audit`, que equivale a `npm audit`.

**Mitigación aplicada:** `yarn up -R cross-spawn ws node-forge terser glob minimatch` actualizó en el lockfile las versiones transitivas a parches dentro de los mismos rangos semver, sin cambiar dependencias directas.

| Paquete | Severidad | Origen | Estado |
|---|---|---|---|
| `cross-spawn` <7.1 | Crítica/alta | `@expo/spawn-async` (CLI) | ✅ Corregido (7.1.2) |
| `ws` 7.x / 8.x (DoS por pong) | Alta | `react-native`, `@expo/cli` (servidor de desarrollo) | ✅ Corregido (7.5.15 / 8.23.2) |
| `node-forge` ≤1.4.2 | Moderada/baja | `@expo/cli` | ✅ Corregido (1.4.4) |
| `terser` <5.51.3 | Moderada | `metro-minify-terser` | ✅ Corregido |
| `tar` <8 (22 avisos) | Alta | `node-gyp` ← `@parcel/watcher` (compilación nativa opcional) | ⚠️ Aceptado: exige un cambio de versión mayor dentro de `node-gyp`. Solo se usa en la máquina de desarrollo para extraer cabeceras de Node; no va en el APK ni procesa archivos de usuarios |
| `glob`, `minimatch`, `inflight` | Moderada | `@expo/cli`, `jest`, `test-exclude` | ⚠️ Aceptado: herramientas de desarrollo, sin entrada controlada por un atacante |
| `whatwg-encoding` (deprecado) | Moderada | `jsdom` (Jest) | ⚠️ Aceptado: solo en tests |

**Conclusión:** ningún aviso que queda llega al bundle de la app (`expo export` solo incluye código de runtime). Se revisará al actualizar el SDK de Expo.

## 3. Permisos nativos (`app.json` → `AndroidManifest.xml` / `Info.plist`)

Verificado con `yarn expo config --type introspect`.

| Permiso | Plataforma | Uso | Momento en que se pide |
|---|---|---|---|
| `CAMERA` / `NSCameraUsageDescription` | Ambas | Foto de la tarea | Al tocar "📷 Cámara" |
| `READ_MEDIA_*` vía Photo Picker; `READ/WRITE_EXTERNAL_STORAGE` con `maxSdkVersion=32` | Android | Galería (alternativa a la cámara) | Al tocar "🖼️ Galería" |
| `NSPhotoLibraryUsageDescription` | iOS | Galería | Al tocar "🖼️ Galería" |
| `ACCESS_FINE/COARSE_LOCATION` / `NSLocationWhenInUseUsageDescription` | Ambas | Ubicación de la tarea | Al crear una tarea |
| `INTERNET` | Android | Supabase / importación | — |
| `RECORD_AUDIO` | Android | **Bloqueado** (`blockedPermissions`, `tools:node="remove"`): `expo-image-picker` lo agregaba para video, que no se usa | — |
| `SYSTEM_ALERT_WINDOW` | Android | **Bloqueado**: solo lo usa el overlay de desarrollo | — |
| `allowBackup=false` | Android | Evita que `adb backup` o el respaldo en la nube copien AsyncStorage y las fotos | — |

**Observación resuelta:** el plugin `expo-location` agregaba `NSLocationAlways*` con un texto genérico en inglés aunque la app nunca pide ubicación en segundo plano. Ahora `app.json` desactiva esos permisos (`locationAlwaysPermission: false`, `locationAlwaysAndWhenInUsePermission: false`, ubicación en segundo plano desactivada en iOS y Android); `expo config --type introspect` confirma que solo queda `NSLocationWhenInUseUsageDescription`.

**Manejo de estados:** `denied` y `blocked` (`canAskAgain=false`) muestran "Permiso requerido" con el botón **"Abrir ajustes"** (`Linking.openSettings`). La tarea se guarda igual, sin foto o con ubicación degradada.

## 4. Exposición de secretos

| Verificación | Resultado |
|---|---|
| `.env` en `.gitignore` | ✅ `.env` y `.env*.local` ignorados; solo `.env.example` se versiona |
| Historial git (`git log --all -p`) con patrones de JWT (`eyJhbGciOi`), `service_role`, claves privadas y API keys | ✅ Sin coincidencias reales |
| Variables `EXPO_PUBLIC_*` | ⚠️ Quedan incrustadas en el bundle **por diseño**. Solo contienen la URL y la *anon key* de Supabase, el dominio, el Client ID y el *audience* de Auth0, que son públicos (app Native sin *client secret*; PKCE reemplaza al secreto). La protección la da RLS. **Nunca** poner la `service_role` / `sb_secret_` key en `.env` |
| Credenciales de prueba E2E | Se pasan como variables de entorno (`E2E_EMAIL`/`E2E_PASSWORD`) y no se versionan |
| Usuario `admin/admin123` sembrado en la versión inicial | ✅ **Eliminado**: era una credencial por defecto conocida |

## 5. Almacenamiento local

| Dato | Dónde | Protección |
|---|---|---|
| Access/refresh token | SecureStore (`session.v2`) | Keychain (iOS) / SharedPreferences cifradas con Android Keystore |
| Clave AES por usuario | SecureStore (`enc.key.<userId>`) | Igual que los tokens; nunca sale del dispositivo |
| Tareas (título, descripción, coordenadas) | AsyncStorage (`tasks:<userId>`) | AES-256-GCM con IV aleatorio y tag de autenticación, prefijo `v1:` |
| Fotos | `documentDirectory/photos/<userId>/` | Sandbox de la app; **no cifradas** (ver riesgos) |
| Contraseñas | — | Ya no se guardan localmente (las maneja Supabase con bcrypt) |

Las tareas antiguas en JSON plano se leen una vez y se vuelven a cifrar en el siguiente guardado.

## 6. Escenarios de prueba (pentest) y resultado

| # | Escenario de ataque | Cómo se probó | Resultado |
|---|---|---|---|
| P1 | Leer tareas desde un volcado de AsyncStorage | `storage.test.ts` → "never writes task content in clear text" | ✅ Solo se ve el texto cifrado `v1:…` |
| P2 | Modificar el texto cifrado | `storage.test.ts` → "detects tampering" (se invierte un byte) | ✅ GCM rechaza el descifrado |
| P3 | Copiar las tareas de un usuario bajo la clave de otro | `storage.test.ts` → "cannot decrypt another user payload" | ✅ Falla el descifrado (claves distintas) |
| P4 | Leer, editar, borrar o suplantar tareas de otro usuario en el servidor | Políticas RLS `auth.uid() = owner_id` + `grant` solo a `authenticated` (`supabase/schema.sql`). Ejecutada el 2026-12-14 contra el proyecto real con dos usuarios (A y B) vía `curl` a `/rest/v1/tasks`: B lista todo → `[]`; B lee la tarea de A por `id` → `[]`; B hace `PATCH` y `DELETE` sobre ella → `[]` (0 filas, la tarea de A queda intacta); B inserta con `owner_id` de A → 403 `42501`; B hace upsert sobre el `id` de A → 403 `42501`; sin sesión → 401; B crea, lee y borra su propia tarea → 201/200/204 y A no la ve | ✅ Superada |
| P5 | Enumerar usuarios por los mensajes de login | `auth.test.ts` → el error 400 se convierte en `INVALID_CREDENTIALS` genérico | ✅ El mensaje es el mismo para usuario inexistente y contraseña incorrecta |
| P6 | Usar un token expirado | `auth.test.ts` → refresco automático; si el refresh devuelve 401 se borra la sesión | ✅ Cierre de sesión forzado |
| P7 | Bajar a HTTP o hacer MITM con una URL `http://` | `sync.test.ts` → "refuses plain HTTP sources" | ✅ `INSECURE_URL` sin llegar a la red. Además ATS (iOS) y Android (targetSdk ≥ 28) bloquean HTTP en claro por defecto en builds release |
| P8 | Payload externo malicioso (caracteres de control, tipos inválidos, duplicados) | `sync.test.ts` → import sanitiza, descarta inválidos y deduplica por `externalId` | ✅ |
| P9 | Una API lenta deja la app colgada | `sync.test.ts` → timeout de 10 s con `AbortController` | ✅ Muestra el error `TIMEOUT` y la tarea sigue `pending` |
| P10 | La ruta local de la foto llega al servidor | `sync.test.ts` → el body del upsert no contiene `file://` | ✅ |
| P11 | Inyección en el filtro de PostgREST al borrar | `deleteRemoteTask` usa `encodeURIComponent(id)` y RLS | ✅ |
| P12 | Credenciales por defecto | Se eliminó `seedDefaultAdmin` | ✅ |
| P13 | Saturar la base con registros abiertos: crear cuentas y llenarlas de tareas o de `location` gigantes | Límites en `supabase/schema.sql`: `id` ≤ 64 caracteres, `location` ≤ 1 KB (`octet_length(location::text)`) y trigger `tasks_quota` con un máximo de 500 tareas por usuario (los upsert de un `id` existente pasan, para que la sincronización siga funcionando en el tope). Cada cuenta queda acotada a unos cientos de KB. Ejecutada el 2026-12-15 contra el proyecto real con una cuenta de prueba: `location` de >1 KB → 400 `23514`; `location` real (~150 B) → 201; `id` de 65 caracteres → 400 `23514`; carga hasta 500 tareas → 201; tarea 501 → 400 "task quota exceeded"; en el tope, upsert y `PATCH` de una tarea existente → 200; tareas de prueba borradas al final | ✅ Superada |

| P14 | Interceptar el código de autorización de Auth0 (otra app registra `mytodos://`) | PKCE S256: `AuthRequest` con `usePKCE`, el `code_verifier` solo vive en memoria; `state` validado por `expo-auth-session` (`auth0.test.ts` verifica `code_verifier` en el intercambio) | ✅ Un código robado no sirve sin el verifier |
| P15 | Tokens de Auth0 legibles en AsyncStorage o en logs | `auth0.test.ts` → la sesión se guarda solo en SecureStore; no hay `console.*` con tokens | ✅ |
| P16 | Seguir usando la app con un refresh token revocado | `auth0.test.ts` → `invalid_grant` borra la sesión; logout revoca el refresh token (`/oauth/revoke`); en la web también cierra la sesión de Auth0 (`/v2/logout`). En el móvil no se abre `/v2/logout` (en Android la pestaña podía quedar atascada), y cada login usa `prompt=login`, así que la cookie de Auth0 que queda en el navegador no permite entrar sin credenciales | ✅ |
| P17 | Leer, editar o borrar eventos de otro usuario; asignarse un `owner_id` ajeno | Políticas `events_*_own` con `auth.jwt()->>'sub'`, `owner_id` congelado por trigger, cliente sin `owner_id` (`events.test.ts`); ids codificados contra inyección de filtros | ✅ Ejecutada en vivo. **API, 2026-12-22, dos cuentas de Supabase:** B crea un evento sin `owner_id` → el servidor lo completa; A lo lee o lo borra → `[]` (0 filas); B cambia `owner_id` → se mantiene el suyo. **App, 2026-12-23, dos cuentas de Auth0:** A (3 eventos) cierra sesión, B se registra y ve "Aún no tienes eventos" y la lista de tareas vacía, crea "Evento de B"; al volver, A ve solo sus 3 eventos. En la tabla quedan tres dueños distintos (una cuenta de Supabase y dos de Auth0, `auth0\|6b2b…` y `auth0\|6b2c…`), cada uno solo con sus filas. Las escrituras cruzadas no se repitieron con tokens de Auth0 (obtenerlos fuera de la app exige habilitar el *password grant* en el tenant); la política es la misma `auth.jwt()->>'sub'` para ambos proveedores |
| P18 | Saturar `events` (registro abierto) o enviar datos fuera de rango | CHECK de largo, estado, coordenadas e `image_url` HTTPS + trigger `events_quota` (200 por usuario) en `events_schema.sql`; el cliente valida antes de enviar. Ejecutada el 2026-12-22 contra el proyecto real con una cuenta de prueba vía `curl` a `/rest/v1/events`. **La primera ejecución encontró un hallazgo:** un evento con `latitude` y sin `longitude` se aceptaba (201), porque con un lado nulo el rango da `NULL` y un CHECK trata `NULL` como válido. Se corrigió exigiendo ambos valores no nulos en `events_coordinates_valid` (`c4f2f4c`). Segunda ejecución: título vacío o de 121 caracteres, descripción de 1001, ubicación de 201, estado inválido, latitud sin longitud, latitud 91, `(0,0)`, `image_url` `http://` o de 2049 caracteres → 400 `23514`; `owner_id` ajeno → 403 `42501`; evento completo válido → 201; carga hasta 200 eventos → 201; evento 201 → 400 "event quota exceeded"; en el tope, `PATCH` de un evento existente → 200; eventos de prueba borrados al final | ✅ Superada (tras corregir el CHECK de coordenadas) |

Ejecutar: `yarn jest` (145 tests, 13 suites).

## 7. Riesgos residuales y recomendaciones

1. **Fotos sin cifrar en disco:** quedan dentro del sandbox de la app y no se respaldan (`allowBackup=false`), pero un dispositivo con root podría leerlas. *Mejora:* cifrarlas con la misma clave AES (afecta el rendimiento al mostrar miniaturas).
2. **Borrado sin conexión:** si una tarea sincronizada se borra sin red, no se elimina en el servidor. *Mejora:* guardar una lista de borrados pendientes.
3. **Sin certificate pinning:** se confía en las CA del sistema. *Mejora:* pinning con un dev build (no se puede en Expo Go).
4. **Registro abierto y rate limiting:** cualquiera con la Publishable key (va dentro de la app) puede crear cuentas. Supabase limita registros e inicios de sesión por IP (la app muestra `RATE_LIMITED` en 429) y P13 acota lo que guarda cada cuenta, pero muchas cuentas desde muchas IPs aún pueden consumir la cuota del plan. En el plan Free no hay cobros extra: al llegar a 500 MB la base queda en solo lectura. *Mitigación:* desactivar "Allow new users to sign up" fuera de las demos y revisar *Usage*; en producción, CAPTCHA (hCaptcha/Turnstile) en Supabase Auth.
5. **Dispositivo con root/jailbreak:** no se detecta. Fuera del alcance del proyecto.
6. **Confirmación de email:** recomendada en Supabase. La app ya maneja el estado `CONFIRM_EMAIL`.
7. **ID token sin verificar la firma en el cliente:** se usa solo para mostrar el email o nombre. Llega directo del endpoint `/oauth/token` por TLS (flujo con código), y la autorización real depende del access token, que Supabase sí verifica. *Mejora:* validar `iss`, `aud` y `exp` del ID token si se usa para algo más.
8. **Sin cascada al borrar usuarios:** `auth0_migration.sql` quita la FK `tasks.owner_id → auth.users` (los usuarios de Auth0 no existen en esa tabla). Borrar un usuario de Supabase ya no borra sus tareas. *Mitigación:* limpiarlas manualmente o con una función programada.
9. **Callback `exp://` en Expo Go:** la URL depende de la IP de la red y se registra en Auth0 solo para desarrollo. En producción se usa el esquema propio `mytodos://auth` (PKCE mitiga el secuestro del esquema; *App Links / Universal Links* lo eliminan).
10. **Expo Web sin keystore:** el navegador no tiene Keychain/Keystore, así que `src/secureStore.ts` guarda los tokens en `sessionStorage` (por pestaña, se borran al cerrarla) y la clave AES en `localStorage`, junto a las tareas cifradas. La clave tiene que durar lo mismo que las tareas: con la clave en `sessionStorage`, cerrar la pestaña dejaba las tareas ilegibles y el siguiente guardado las borraba (hallazgo de la revisión de código, corregido). Por eso, **en web el cifrado local casi no protege** (la clave está al lado de los datos) y un XSS en el mismo origen podría leer tokens, clave y tareas. Si una carga no se puede descifrar, se aparta en `tasks:<id>:unreadable` antes de cualquier guardado. *Mitigación:* sin HTML de terceros ni `dangerouslySetInnerHTML`, React escapa el texto, CSP estricta al publicar y el origen exacto registrado en Auth0 (*Allowed Web Origins*). *Mejora:* patrón BFF (tokens en cookie `HttpOnly`) si la versión web pasa a producción.
