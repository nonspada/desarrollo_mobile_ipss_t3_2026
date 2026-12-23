<div align="center">

# ✓ MyToDos

**Lista de tareas móvil y multiusuario, con cámara, GPS, sincronización REST y datos cifrados.**

![Expo SDK 58](https://img.shields.io/badge/Expo_SDK-58-000020?logo=expo&logoColor=white)
![React Native 0.88](https://img.shields.io/badge/React_Native-0.88-61DAFB?logo=react&logoColor=black)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth_%2B_REST-3FCF8E?logo=supabase&logoColor=white)
![Auth0](https://img.shields.io/badge/Auth0-OIDC_%2B_PKCE-EB5424?logo=auth0&logoColor=white)
![Material Design 3](https://img.shields.io/badge/Material_Design-3-757575?logo=materialdesign&logoColor=white)
![Expo Web](https://img.shields.io/badge/Expo_Web-responsive-4630EB?logo=googlechrome&logoColor=white)
![Jest 124 tests](https://img.shields.io/badge/Jest-124_tests-C21325?logo=jest&logoColor=white)
![Pentest 13/13](https://img.shields.io/badge/Pentest-13%2F13-0F766E)

<img src="docs/screenshots/01-login.png" width="200" />&nbsp;&nbsp;
<img src="docs/screenshots/08-tareas-sincronizadas.png" width="200" />&nbsp;&nbsp;
<img src="docs/screenshots/10-importacion-tareas.png" width="200" />

</div>

| | |
|---|---|
| **Evaluación** | Examen (rama `EXAMEN`) |
| **Alumno** | Patricio Aliste Salas |
| **Profesor** | Boris Belmar Muñoz |

## Contenido

[Funcionalidades](#funcionalidades) · [Demostración](#demostración) · [Evidencia Examen](#evidencia-examen) · [Arquitectura](#arquitectura) · [Puesta en marcha](#puesta-en-marcha) · [Seguridad](#seguridad) · [Calidad y pruebas](#calidad-y-pruebas) · [Estructura](#estructura) · [Documentación](#documentación) · [Desarrollo asistido por IA](#desarrollo-asistido-por-ia) · [Limitaciones](#limitaciones)

---

## Funcionalidades

| | Funcionalidad | Detalle |
|---|---|---|
| 🔑 | **Auth0 (OIDC)** | "Continuar con Auth0": Universal Login con Authorization Code + PKCE. Tokens en SecureStore, refresco con rotación, cancelación y errores manejados. Cerrar sesión revoca el token y la sesión SSO. |
| 🔐 | **Cuenta con correo** | Registro e inicio de sesión con email en Supabase Auth (se mantiene junto a Auth0). La sesión se renueva sola; si no se puede renovar, se cierra. |
| 📅 | **Eventos (CRUD remoto)** | Lista con pull-to-refresh, detalle, formulario validado para crear y editar, y eliminación con confirmación, todo contra Supabase. Estados de carga, vacío y error de red. |
| 🌐 | **Móvil + Expo Web** | La misma app corre en Expo Go / emulador y en el navegador (`yarn web`), con columna centrada de 720 px en pantallas anchas y alternativas web para lo que es solo nativo. |
| ♿ | **Material Design 3 y accesibilidad** | Tokens MD3, áreas táctiles de 48 dp, contraste AA, roles, etiquetas, estados y anuncios *live* para lectores de pantalla. |
| 📝 | **Tareas** | Crear con título, descripción, foto y ubicación; editar título, descripción y foto; eliminar con confirmación. |
| 📷 | **Cámara y galería** | Foto con la cámara nativa o desde la galería. Se comprime y se copia al almacenamiento permanente de la app. |
| 📍 | **GPS** | Latitud, longitud, precisión y hora al guardar la tarea, con timeout de 8 s. |
| 🛂 | **Permisos just-in-time** | Cámara, galería y ubicación se piden al usarlas. Si se deniegan o bloquean: alerta "Permiso requerido" con **"Abrir ajustes"**, y la tarea se crea igual. |
| ☁️ | **Sincronización REST** | "Sincronizar" sube las tareas pendientes. Cada tarea indica `☁️ sincronizada` o `⏳ pendiente`, con contador y mensaje si falla la red. |
| ⬇️ | **Importación externa** | "Importar" trae tareas de una API REST configurable (por defecto JSONPlaceholder) sin duplicar las ya importadas. |
| 🛡️ | **Protección de datos** | Tareas cifradas con AES-256-GCM (clave por usuario en Keystore/Keychain), tokens en `expo-secure-store`, solo HTTPS, entradas sanitizadas y límites de uso en el servidor. |

> [!NOTE]
> La app funciona sin conexión: las tareas se guardan cifradas en el dispositivo y quedan `pending` hasta la próxima sincronización.

## Demostración

Capturas del módulo de tareas en un Android físico con Expo Go, conectado a Supabase. La contraseña y las coordenadas GPS están censuradas.

<table>
  <tr>
    <td align="center" width="50%"><img src="docs/screenshots/01-login.png" width="230" /><br/><sub><b>01</b> · Login con email y contraseña</sub></td>
    <td align="center" width="50%"><img src="docs/screenshots/02-login-input-datos.png" width="230" /><br/><sub><b>02</b> · Credenciales completadas ("Mostrar"/"Ocultar")</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/03-login-error-credenciales.png" width="230" /><br/><sub><b>03</b> · Error genérico con una cuenta que aún no existe</sub></td>
    <td align="center"><img src="docs/screenshots/04-registro-cuenta.png" width="230" /><br/><sub><b>04</b> · "Crear cuenta": registro en Supabase Auth</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/05-vista-previa-captura-foto.png" width="230" /><br/><sub><b>05</b> · Cámara nativa: vista previa antes de confirmar</sub></td>
    <td align="center"><img src="docs/screenshots/06-registro-nueva-tarea-con-foto.png" width="230" /><br/><sub><b>06</b> · Formulario con la foto adjunta</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/07-tarea-pendiente-sincronizar.png" width="230" /><br/><sub><b>07</b> · Tarea con foto y GPS (±precisión, hora), ⏳ pendiente</sub></td>
    <td align="center"><img src="docs/screenshots/08-tareas-sincronizadas.png" width="230" /><br/><sub><b>08</b> · Tras sincronizar: ☁️ sincronizadas; una "poco precisa" (&gt;50 m)</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/09-aislamiento-otro-usuario.png" width="230" /><br/><sub><b>09</b> · Otro usuario solo ve sus propias tareas</sub></td>
    <td align="center"><img src="docs/screenshots/10-importacion-tareas.png" width="230" /><br/><sub><b>10</b> · "Importar": 10 tareas de la API externa</sub></td>
  </tr>
</table>

## Evidencia Examen

Capturas nuevas del Examen, en [`docs/screenshots/examen/`](docs/screenshots/examen/) (distintas de las de [Demostración](#demostración)).

> [!IMPORTANT]
> **Pendientes de captura manual antes de la entrega:** las 5 imágenes de la tabla. Hasta entonces los enlaces aparecen rotos. Censurar correo, contraseña, URL/keys de Supabase y coordenadas.

| Captura | Entorno | Qué muestra |
|---|---|---|
| <img src="docs/screenshots/examen/mobile-auth0-login.png" width="200" alt="Pantalla de inicio de sesión con el botón Continuar con Auth0 y el Universal Login de Auth0 abierto en Expo Go" /> | Android · Expo Go (`<dispositivo>`, `<resolución>`, Android `<versión>`) | `mobile-auth0-login.png` — Inicio de sesión Auth0 en Expo Go / emulador móvil |
| <img src="docs/screenshots/examen/mobile-events-md3.png" width="200" alt="Lista de eventos con tarjetas Material Design 3, pestañas Tareas y Eventos y botón Nuevo evento en el móvil" /> | Android · Expo Go (`<dispositivo>`, `<resolución>`, Android `<versión>`) | `mobile-events-md3.png` — Lista/CRUD de eventos con Material Design 3 en móvil |
| <img src="docs/screenshots/examen/web-events-md3.png" width="320" alt="App en el navegador con la lista de eventos centrada en una columna de 720 píxeles sobre un escritorio ancho" /> | Expo Web · `<navegador>` (`1440×900`, `<SO>`) | `web-events-md3.png` — App en el navegador (Expo Web) con diseño responsivo MD3 y CRUD de eventos |
| <img src="docs/screenshots/examen/web-event-form-a11y.png" width="320" alt="Formulario de creación de evento en el navegador con errores de validación marcados bajo cada campo" /> | Expo Web · `<navegador>` (`1440×900`, `<SO>`) | `web-event-form-a11y.png` — Formulario de creación/edición de evento en Expo Web con validaciones MD3 |
| <img src="docs/screenshots/examen/yarn-jest-pass.png" width="320" alt="Terminal con la salida de yarn jest: 12 suites y 124 pruebas aprobadas" /> | Terminal · Linux (`yarn jest`) | `yarn-jest-pass.png` — `yarn jest` con todas las pruebas en verde (12 suites, 124 tests) |

## Arquitectura

```mermaid
flowchart LR
    subgraph Dispositivo
        UI["App.tsx (pestañas Tareas/Eventos)<br/>LoginScreen · TaskForm · TaskItem · EventsScreen"]
        HW["Cámara / Galería / GPS"]
        LS[("AsyncStorage<br/>tareas cifradas AES-256-GCM")]
        SS[("SecureStore<br/>tokens + clave por usuario")]
    end
    subgraph Supabase
        AUTH["Auth<br/>/auth/v1 (JWT)"]
        REST["PostgREST<br/>/rest/v1/tasks · /rest/v1/events"]
        DB[("Postgres<br/>RLS + límites de uso")]
    end
    EXT["API externa<br/>(JSONPlaceholder)"]
    A0["Auth0<br/>Universal Login (PKCE)"]

    UI --- HW
    UI --> LS
    UI --> SS
    UI -- "HTTPS · fetch" --> AUTH
    UI -- "HTTPS · upsert" --> REST --> DB
    UI -- "HTTPS · import" --> EXT
    UI -- "HTTPS · OIDC" --> A0
    A0 -. "JWKS (Third-Party Auth)" .-> REST
```

Supabase se consume con `fetch` nativo (`src/api.ts`: solo HTTPS, timeout de 10 s, errores tipados), sin SDK. No hay librería de navegación: el login y las pestañas Tareas/Eventos se resuelven con estado en `App.tsx` (ver [`docs/3_STACK.md`](docs/3_STACK.md)).

### Reglas principales

| Regla | Definición |
|---|---|
| Aislamiento local | Tareas guardadas por usuario (`tasks:<userId>`) y cifradas con su propia clave: un usuario no puede descifrar las de otro |
| Aislamiento remoto | RLS en Supabase (`auth.jwt()->>'sub' = owner_id`): cada usuario, de Supabase o de Auth0, solo lee y escribe sus filas |
| Límites de uso | Máximo 500 tareas y 200 eventos por usuario, `location` ≤ 1 KB e `id` ≤ 64 caracteres, aplicados por la base de datos |
| Login sin enumeración | Credenciales inválidas → mensaje genérico, sin indicar si falló el email o la contraseña |
| Estado de foto | Cancelación, permiso denegado o bloqueado, o error → la tarea se crea sin foto (`photoUri: null`) |
| Estado de GPS | `granted` (≤ 50 m) · `low_accuracy` (> 50 m, coordenadas igual guardadas) · `denied` · `unavailable` (timeout, error de hardware o lectura `(0,0)`) |
| Estado de sincronización | `pending` al crear, editar o importar · `synced` solo si el servidor recibió exactamente esa versión |
| Importación sin duplicados | Cada tarea importada guarda `externalId = <host>:<id>`; se omiten repetidos e ítems inválidos |
| Edición | Título, descripción y foto son editables; la ubicación queda fija desde el alta |

Detalle en [`docs/2_DOMAIN.md`](docs/2_DOMAIN.md).

<details>
<summary><b>Stack y versiones</b></summary>

| Necesidad | Tecnología | Versión |
|---|---|---|
| Framework | Expo (Expo Go, flujo administrado) | `58.0.22` |
| UI | React Native / React | `0.88.1` / `19.3.0` |
| Lenguaje | TypeScript (`strict`) | `6.0.3` |
| Package manager | Yarn Berry (`nodeLinker: node-modules`) | `4.18.1` |
| Cámara y galería | `expo-image-picker` | `58.0.10` |
| Persistencia de foto | `expo-file-system` | `58.0.14` |
| GPS | `expo-location` | `58.0.22` |
| Cifrado AES-256-GCM, UUID y PKCE | `expo-crypto` | `58.0.8` |
| OAuth 2.0 / OIDC (Auth0) | `expo-auth-session` + `expo-web-browser` | `58.0.20` / `58.1.0` |
| Tokens y claves de cifrado | `expo-secure-store` | `58.0.3` |
| Persistencia de tareas (cifradas) | `@react-native-async-storage/async-storage` | `2.2.0` |
| Cliente HTTP | `fetch` nativo | — |
| Backend | Supabase Auth + PostgREST (sin SDK) | — |
| Pruebas | `jest` + `jest-expo` + `@testing-library/react-native` | `30.5.2` / `58.0.15` / `14.1.0` |
| Pruebas E2E (`e2e/`, proyecto aparte) | Appium + UiAutomator2/XCUITest + WebdriverIO | `^4.1` / `^10.2` |

La app no usa librerías de red ni de cifrado de terceros: la red usa `fetch` y el cifrado usa `expo-crypto`. Auth0 usa `expo-auth-session` y `expo-web-browser`, que funcionan en Expo Go, y Expo Web usa `react-native-web`. MD3 se implementa con tokens propios, sin `react-native-paper`. Detalle en [`docs/3_STACK.md`](docs/3_STACK.md).

</details>

## Puesta en marcha

### Requisitos

- Node.js y Yarn Berry `4.18.1` (fijado en `package.json`; nunca `npm`/`pnpm`).
- Un proyecto de **Supabase** (el plan Free basta).
- **Expo Go** en un teléfono Android o iPhone. Para cámara y GPS conviene un dispositivo físico.

### 1. Configurar Supabase (una sola vez)

1. En el **SQL Editor**, ejecutar [`supabase/schema.sql`](supabase/schema.sql). Crea la tabla `tasks`, los permisos para usuarios autenticados, las políticas RLS y los límites de uso.
2. En **Authentication → Sign In / Providers**, dejar Email activado. Para desarrollo se puede desactivar **"Confirm email"**; si queda activo, el usuario debe confirmar el correo antes de entrar.
3. En **Project Settings → API**, copiar la **Project URL** y la **Publishable key** (`sb_publishable_…`).

> [!IMPORTANT]
> La URL va **sin** `/rest/v1/` (la app agrega las rutas). Nunca uses la *Secret key* ni la `service_role`: todo lo que empieza con `EXPO_PUBLIC_` queda dentro de la app.

### 2. Instalar y ejecutar

```bash
yarn install
cp .env.example .env    # completar con los datos del paso anterior
yarn expo start -c      # -c limpia la caché para tomar los valores del .env
yarn web                # misma app en el navegador (http://localhost:8081)
```

| Variable | Uso |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Auth (`/auth/v1`) y sincronización (`/rest/v1/tasks`); debe ser HTTPS |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Publishable key (o *anon key* en proyectos antiguos). Es pública; la seguridad la dan RLS y los límites |
| `EXPO_PUBLIC_IMPORT_URL` | API externa para "Importar" (por defecto JSONPlaceholder `/todos`) |

### 3. Usar la app

1. Escanear el QR con Expo Go.
2. Tocar **"¿No tienes cuenta? Regístrate"** y crear una cuenta (contraseña de 8 caracteres o más).
3. Agregar una tarea con "📷 Cámara" o "🖼️ Galería". La ubicación se captura al guardar.
4. "☁️ Sincronizar" sube las pendientes; "⬇️ Importar" trae tareas externas sin duplicarlas.

### 4. Auth0 y Eventos (Examen)

La configuración de Auth0 (app Native, callback `exp://<IP>:8081/--/auth` y `mytodos://auth`, API con *audience*, Action `role=authenticated`), la integración Third-Party Auth de Supabase y los scripts `auth0_migration.sql` y `events_schema.sql` se explican paso a paso en [`docs/EXAMEN_SETUP.md`](docs/EXAMEN_SETUP.md). Para Expo Web hay que agregar además `http://localhost:8081/auth` como callback y logout, y `http://localhost:8081` en *Allowed Web Origins* (ver [§2.1](docs/EXAMEN_SETUP.md#21-urls-para-expo-web)). El contrato de la API de eventos está en [`docs/EVENTS_API.md`](docs/EVENTS_API.md).

| Variable | Uso |
|---|---|
| `EXPO_PUBLIC_AUTH0_DOMAIN` | Tenant de Auth0, sin `https://` |
| `EXPO_PUBLIC_AUTH0_CLIENT_ID` | Client ID de la aplicación Native (sin secret) |
| `EXPO_PUBLIC_AUTH0_AUDIENCE` | Identificador de la API de Auth0; necesario para que Supabase acepte el token |

## Seguridad

| Capa | Medida |
|---|---|
| Autenticación | Auth0 (Authorization Code + PKCE, refresh con rotación, revocación al salir) o Supabase Auth; refresco automático y cierre forzado si el refresh es rechazado |
| Datos en el dispositivo | AES-256-GCM con una clave por usuario; tokens y claves solo en `expo-secure-store`; `allowBackup=false`. En web, `sessionStorage` (se borra al cerrar la pestaña) |
| Red | Solo HTTPS (`INSECURE_URL` si no), timeout de 10 s, sin `service_role` en la app |
| Servidor | RLS por `owner_id` = `sub` verificado (Supabase o Auth0); sin acceso para usuarios anónimos; 500 tareas y 200 eventos por usuario, tamaño acotado por fila |
| Entradas | Texto sanitizado (caracteres de control, largo máximo 120/1000) e importación validada |
| Permisos nativos | Solicitados just-in-time; micrófono y overlay bloqueados |

> [!WARNING]
> El registro está abierto y la Publishable key va dentro de la app, así que cualquiera podría crear cuentas. Los límites acotan lo que guarda cada una, y en el plan Free no hay cobros extra (al llegar a 500 MB la base queda en solo lectura). Fuera de las demos conviene desactivar **"Allow new users to sign up"** en Supabase y revisar **Usage**.

La auditoría completa (dependencias, permisos, secretos, almacenamiento y **13 escenarios de pentest**, incluidos el aislamiento entre usuarios y los límites de uso probados contra Supabase) está en [`SECURITY_AUDIT.md`](SECURITY_AUDIT.md).

## Calidad y pruebas

```bash
yarn tsc --noEmit                                                                 # tipos
yarn jest                                                                         # 124 tests unitarios, de componente, accesibilidad y web
yarn expo export --platform android --output-dir /tmp/check && rm -rf /tmp/check  # smoke bundle (Metro)
yarn expo export --platform web --output-dir /tmp/web && rm -rf /tmp/web        # smoke bundle web
```

| Suite | Cubre | Mock clave |
|---|---|---|
| `auth.test.ts` | login/registro, errores genéricos, validación previa, refresco de token, sesión expirada, logout sin red | `fetch`, `expo-secure-store` |
| `storage.test.ts` | aislamiento por usuario, cifrado en reposo, detección de manipulación, migración de tareas sin cifrar, orden de escrituras | AES real de Node, `AsyncStorage` |
| `sync.test.ts` | upsert de pendientes, errores de red/servidor, importación, deduplicación, sanitización, HTTPS, timeout | `fetch` |
| `location.test.ts` | permiso denegado, precisión aceptable/baja, error de hardware, coordenadas `(0,0)` | `expo-location` |
| `photos.test.ts` | cámara/galería, denegado vs. bloqueado, cancelación, copia persistente, fallo de filesystem | `expo-image-picker`, `expo-file-system` |
| `TaskForm.test.tsx` | foto y GPS adjuntos a la tarea, "Abrir ajustes", cancelación, GPS denegado | `photos`, `location` |
| `App.test.tsx` | login/logout, estados de sincronización | `auth`, `storage`, `sync` |
| `auth0.test.ts` | PKCE + *audience*, tokens solo en SecureStore, cancelación, `access_denied`, red, refresco con rotación, `invalid_grant`, logout | `expo-auth-session`, `expo-web-browser` |
| `events.test.ts` | CRUD (rutas, payloads, sin `owner_id`), ids codificados, errores HTTP/PostgREST, validación y fechas | `fetch` |
| `EventsScreen.test.tsx` | vacío, error + reintentar, pull-to-refresh, detalle, validación anunciada, crear, error del servidor, eliminar con confirmación | `events` |
| `web.test.ts` | `Platform.OS = 'web'`: `sessionStorage` en vez de SecureStore, `Alert` → `window.confirm`, permisos sin "Abrir ajustes", foto sin filesystem | `expo-secure-store`, `expo-file-system` |
| `a11y.test.tsx` | contraste WCAG AA de los roles MD3, 48 dp, roles, etiquetas y estados, errores de Auth0 como alerta, pestañas protegidas | `auth`, `storage`, `events` |

No hay ESLint configurado.

<details>
<summary><b>Pruebas E2E (Appium + WebdriverIO)</b></summary>

Proyecto Yarn independiente en `e2e/`, para que Appium no entre al bundle de la app. Requiere Android SDK con emulador, JDK 17+ y un APK compilado (Appium no puede controlar Expo Go). Ver [`e2e/README.md`](e2e/README.md).

```bash
cd e2e && yarn install && yarn drivers
APP_PATH=../android/app/build/outputs/apk/release/app-release.apk \
E2E_EMAIL=tester@example.com E2E_PASSWORD='********' yarn test
```

| Spec | Valida |
|---|---|
| GPS | Ubicación simulada con `driver.setGeoLocation`; la tarea muestra coordenadas y estado `pendiente` |
| Cámara | Abre la cámara del sistema, toma la foto, muestra la vista previa y guarda la tarea |
| Sync | "Sincronizar" deja `0 pendientes` sin errores |

> [!NOTE]
> Las specs están configuradas pero **todavía no se han ejecutado** contra un emulador (ver `docs/6_CIERRE.md`).

</details>

<details>
<summary><b>QA manual</b></summary>

1. Registrar un usuario y crear una tarea con foto y ubicación: se ven las coordenadas y la precisión.
2. Cerrar la app por completo y reabrir: la sesión, la foto y la ubicación siguen ahí.
3. "Sincronizar" con conexión: la tarea pasa a `☁️ sincronizada`. En modo avión: "Sin conexión con el servidor." y queda `⏳ pendiente`.
4. "Importar" dos veces seguidas: la segunda vez dice "No hay tareas nuevas para importar."
5. Cerrar sesión y entrar con otra cuenta: solo se ven las tareas de esa cuenta.
6. Denegar o bloquear la cámara: "Permiso requerido" → "Abrir ajustes", sin crash. La galería funciona.
7. Denegar la ubicación: la tarea se crea con el badge "sin ubicación".

</details>

## Estructura

<details>
<summary><b>Árbol del proyecto</b></summary>

```
App.tsx               # pantalla principal: sesión, lista, sincronizar/importar y formulario
src/theme.ts          # tokens Material Design 3 (color, tipografía, forma, espaciado, elevación)
src/ui.tsx            # componentes MD3 accesibles: Button, TextField, StatusMessage, SegmentedButtons
src/types.ts          # tipos User, Task (syncStatus, externalId), TaskLocation
src/config.ts         # variables EXPO_PUBLIC_* (URL de Supabase, key, URL de importación)
src/api.ts            # fetch JSON: solo HTTPS, timeout, ApiError
src/auth.ts           # adaptador de sesión (Supabase o Auth0): login, refresco y logout en SecureStore
src/auth0.ts          # Auth0 Universal Login: PKCE, intercambio de código, refresco, revocación
src/crypto.ts         # AES-256-GCM con una clave por usuario (expo-crypto + SecureStore)
src/secureStore.ts    # SecureStore en móvil; sessionStorage en web
src/webAlert.ts       # Alert.alert → window.confirm/alert en web (react-native-web no lo implementa)
src/storage.ts        # tareas cifradas en AsyncStorage, por usuario, con migración de tareas sin cifrar
src/sync.ts           # subida de pendientes, borrado remoto e importación externa sin duplicados
src/sanitize.ts       # limpieza de texto y validación de email
src/permissions.ts    # alerta "Permiso requerido" con el botón "Abrir ajustes"
src/photos.ts         # cámara o galería (expo-image-picker) + copia persistente (expo-file-system)
src/location.ts       # GPS (expo-location) con timeout y validación de precisión
src/LoginScreen.tsx   # "Continuar con Auth0" + login/registro con email
src/events.ts         # CRUD de eventos contra PostgREST, validación y mapeo de errores
src/EventsScreen.tsx  # lista con pull-to-refresh, estados vacío/error, navegación a detalle y formulario
src/EventDetail.tsx   # detalle de un evento con editar/eliminar
src/EventForm.tsx     # formulario validado de alta/edición de eventos
src/TaskForm.tsx      # formulario de alta/edición (foto, GPS en el alta)
src/TaskItem.tsx      # tarjeta: miniatura, ubicación con coordenadas, estado de sincronización
__tests__/            # Jest: auth, auth0, storage, sync, events, photos, location, TaskForm, App, EventsScreen, a11y, web
test-utils/           # mocks nativos deterministas (AES real de Node, SecureStore en memoria)
e2e/                  # Appium + WebdriverIO (proyecto Yarn aparte)
supabase/schema.sql   # tabla tasks, permisos, políticas RLS y límites de uso
supabase/auth0_migration.sql # owner_id de tasks a text + RLS por sub (usuarios Auth0)
supabase/events_schema.sql   # tabla events, restricciones, trigger updated_at, cuota y RLS
.env.example          # variables de entorno (copiar a .env, que no se versiona)
SECURITY_AUDIT.md     # auditoría de seguridad y pentest
docs/                 # documentación de producto y decisiones técnicas
```

</details>

## Documentación

| Documento | Contenido |
|---|---|
| [`1_BRIEF.md`](docs/1_BRIEF.md) | Objetivo, alcance, fuera de alcance y criterios de éxito |
| [`2_DOMAIN.md`](docs/2_DOMAIN.md) | Entidades (`User`, `Task`, `TaskLocation`) y reglas de negocio |
| [`3_STACK.md`](docs/3_STACK.md) | Stack heredado, justificación de cada paquete y configuración nativa |
| [`4_DESIGN.md`](docs/4_DESIGN.md) | Diagramas de componentes y flujos (login, alta de tarea con foto + GPS) |
| [`5_MVP.md`](docs/5_MVP.md) | Historias de usuario, criterios de aceptación y matriz de estados de permisos |
| [`6_CIERRE.md`](docs/6_CIERRE.md) | Verificación, checklist de cierre, riesgos, trabajo futuro y bitácora técnica por fase |
| [`EXAMEN_SETUP.md`](docs/EXAMEN_SETUP.md) | Configuración de Auth0 y Supabase, variables, checklist MD3/accesibilidad y pruebas manuales |
| [`EVENTS_API.md`](docs/EVENTS_API.md) | Contrato de la API de eventos: rutas, payloads, códigos y ejemplos curl |
| [`SECURITY_AUDIT.md`](SECURITY_AUDIT.md) | Auditoría de dependencias, permisos, secretos y almacenamiento; pentest |
| [`e2e/README.md`](e2e/README.md) | Cómo compilar el APK y ejecutar las pruebas Appium |
| [`AGENTS.md`](AGENTS.md) · [`CLAUDE.md`](CLAUDE.md) | Instrucciones para agentes de código (ver la sección siguiente) |

## Desarrollo asistido por IA

El proyecto comenzó con el arnés **OMP** (`.omp/AGENTS.md`) y hoy usa **Claude Code**: las convenciones de OMP se fusionaron en [`AGENTS.md`](AGENTS.md), [`CLAUDE.md`](CLAUDE.md) lo importa y agrega lo propio del arnés, y `.claude/` versiona solo los permisos compartidos ([`settings.json`](.claude/settings.json)) y las skills ([`efficiency`](.claude/skills/efficiency/SKILL.md)). Las notas personales y `settings.local.json` siguen ignorados por git.

<details>
<summary><b>Por qué los prompts y skills están en inglés</b></summary>

Los archivos que lee el agente (`AGENTS.md`, `CLAUDE.md`, `SKILL.md`), el código, los comentarios y los commits están en **inglés**. La interfaz, este README, `docs/` y `SECURITY_AUDIT.md` siguen en **español**, porque los leen los usuarios y el evaluador.

| Motivo | Detalle |
|---|---|
| Costo de contexto | Estos archivos se cargan en **cada** sesión. Los tokenizadores están optimizados para inglés: el mismo texto en español suele ocupar más tokens, lo que deja menos espacio para el código y encarece cada interacción. |
| Precisión de las instrucciones | Los términos técnicos (*hook*, *mock*, *lockfile*, *just-in-time*, *RLS*) se usan sin traducciones ambiguas, y los modelos siguen las instrucciones de forma más consistente en el idioma en que se entrenaron mayoritariamente. |
| Coherencia con el código | Identificadores, APIs de Expo/React Native, errores de las herramientas y commits ya están en inglés: el agente no mezcla idiomas. |
| Portabilidad | `AGENTS.md` es un estándar abierto que leen distintos agentes; en inglés lo puede usar cualquier herramienta o colaborador. |

La regla queda escrita en `AGENTS.md` y `CLAUDE.md`, para que cualquier agente mantenga en español los textos visibles para el usuario.

</details>

## Limitaciones

- Borrar una tarea sin conexión no la elimina en el servidor (el borrado remoto es *best effort*).
- Las fotos no se suben al servidor (solo los metadatos) y se guardan sin cifrar dentro del sandbox de la app.
- La sincronización solo sube cambios: no descarga tareas creadas en otro dispositivo.
- No hay recuperación de contraseña (con correo), CAPTCHA ni certificate pinning.
- En Expo Go, la URL de callback de Auth0 (`exp://<IP>:8081/--/auth`) cambia con la IP de la red y hay que actualizarla en Auth0.
- La fecha del evento se escribe como texto `AAAA-MM-DD HH:mm` (sin selector nativo, para no agregar dependencias).
- Los eventos solo existen en el servidor: sin conexión no se pueden ver ni editar.
- Al llegar al tope de 500 tareas, la sincronización se detiene (con su mensaje) hasta eliminar tareas; las nuevas quedan `pending`.
- En Expo Web no hay keystore: la sesión y la clave AES viven en `sessionStorage`, así que al cerrar la pestaña hay que volver a entrar y las tareas locales ya no se pueden descifrar (aviso "No se pudieron descifrar tus tareas locales"). Las sincronizadas siguen en Supabase, pero la app no las descarga. Las fotos quedan como `blob:` y no sobreviven a la recarga; el GPS depende del permiso del navegador.
- Una foto por tarea, sin recorte; la ubicación se muestra como coordenadas, sin mapa.
- Umbral de precisión GPS (50 m) fijo en `location.ts`, no configurable desde la UI.
