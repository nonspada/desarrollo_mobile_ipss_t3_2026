# MyToDos

| | |
|---|---|
| **Evaluación** | Sumativa n° 3 (rama `EV3`) |
| **Alumno** | Patricio Aliste Salas |
| **Profesor** | Boris Belmar Muñoz |

Lista de tareas (To-Do) móvil y multiusuario. Cada tarea puede llevar una foto (cámara o galería) y la ubicación GPS del momento en que se creó. Se sincroniza con una API REST (Supabase) y puede importar tareas desde una API externa.

> **Backend:** Supabase, consumido con `fetch` (sin SDK), entrega la autenticación con JWT y la tabla `tasks` protegida con Row Level Security. La app funciona sin conexión: las tareas se guardan cifradas en el dispositivo y quedan como `pending` hasta la próxima sincronización.

## Funcionalidades

- **Cuenta:** registro e inicio de sesión con email y contraseña en Supabase Auth. La sesión se renueva sola y, si no se puede renovar, se cierra. Cerrar sesión revoca el token y vuelve al login.
- **Tareas:** crear con título, descripción, foto y ubicación; editar título, descripción y foto; eliminar con confirmación.
- **Cámara y galería:** foto con la cámara nativa o elegida desde la galería (útil en emuladores sin cámara). Se comprime y se copia al almacenamiento permanente de la app.
- **GPS:** se captura al guardar la tarea (latitud, longitud, precisión y hora) con un timeout de 8 s. Se muestra en el detalle de la tarea.
- **Permisos just-in-time:** cámara, galería y ubicación se piden recién al usarlas. Si el usuario los deniega o bloquea, aparece "Permiso requerido" con el botón **"Abrir ajustes"**, y la tarea se crea igual.
- **Sincronización REST:** "☁️ Sincronizar" sube las tareas pendientes. Cada tarea muestra si está `☁️ sincronizada` o `⏳ pendiente`, y hay un contador de pendientes y un mensaje cuando la red falla.
- **Importación externa:** "⬇️ Importar" trae tareas desde una API REST configurable (por defecto JSONPlaceholder), las adapta al modelo `Task` y no duplica las que ya se importaron.
- **Protección de datos:** tareas cifradas con AES-256-GCM (una clave por usuario en el Keystore/Keychain), tokens en `expo-secure-store`, solo HTTPS y entradas sanitizadas. Detalle en [`SECURITY_AUDIT.md`](SECURITY_AUDIT.md).

### Reglas principales

| Regla | Definición |
|---|---|
| Aislamiento local | Tareas guardadas por usuario (`tasks:<userId>`) y cifradas con su propia clave: un usuario no puede descifrar las de otro |
| Aislamiento remoto | RLS en Supabase (`auth.uid() = owner_id`): cada usuario solo lee y escribe sus filas |
| Login sin enumeración | Credenciales inválidas → mensaje genérico, sin indicar si falló el email o la contraseña |
| Estado de foto | Cancelación, permiso denegado o bloqueado, o error → la tarea se crea sin foto (`photoUri: null`) |
| Estado de GPS | `granted` (≤ 50 m) · `low_accuracy` (> 50 m, coordenadas igual guardadas) · `denied` (permiso rechazado) · `unavailable` (timeout, error de hardware o lectura `(0,0)`) |
| Estado de sincronización | `pending` al crear, editar o importar · `synced` solo si el servidor recibió exactamente esa versión (una edición durante la sincronización sigue `pending`) |
| Importación sin duplicados | Cada tarea importada guarda `externalId = <host>:<id>`; se omiten repetidos e ítems inválidos |
| Edición | Título, descripción y foto son editables; la ubicación queda fija desde el alta |

El detalle está en [`docs/2_DOMAIN.md`](docs/2_DOMAIN.md).

## Stack

| Necesidad | Tecnología | Versión instalada |
|---|---|---|
| Framework | Expo (Expo Go, flujo administrado) | `58.0.22` |
| UI | React Native | `0.88.1` |
| UI | React | `19.3.0` |
| Lenguaje | TypeScript (`strict`) | `6.0.3` |
| Package manager | Yarn Berry (`nodeLinker: node-modules`) | `4.18.1` |
| Cámara y galería | `expo-image-picker` | `58.0.10` |
| Persistencia de foto | `expo-file-system` | `58.0.14` |
| GPS | `expo-location` | `58.0.22` |
| Cifrado AES-256-GCM y UUID | `expo-crypto` | `58.0.8` |
| Tokens y claves de cifrado | `expo-secure-store` | `58.0.3` |
| Persistencia de tareas (cifradas) | `@react-native-async-storage/async-storage` | `2.2.0` |
| Cliente HTTP | `fetch` nativo (`src/api.ts`: solo HTTPS, timeout, errores tipados) | — |
| Backend | Supabase Auth + PostgREST (sin SDK) | — |
| Barra de estado | `expo-status-bar` | `58.0.4` |
| Pruebas unitarias e integración | `jest` + `jest-expo` + `@testing-library/react-native` | `30.5.2` / `58.0.15` / `14.1.0` |
| Pruebas E2E (proyecto aparte en `e2e/`) | Appium + UiAutomator2/XCUITest + WebdriverIO | `^4.1` / `^10.2` |

EV3 no agrega dependencias a la app: la red usa `fetch` y el cifrado usa el módulo AES de `expo-crypto`, que ya estaba instalado. Detalle de cada paquete en [`docs/3_STACK.md`](docs/3_STACK.md).

## Requisitos

- Node.js y Yarn Berry (`4.18.1`, fijado por `packageManager` en `package.json`; nunca `npm`/`pnpm`).
- Un proyecto de **Supabase** (el plan gratuito basta) con [`supabase/schema.sql`](supabase/schema.sql) aplicado.
- App **Expo Go** instalada en un teléfono Android o iPhone.
- Para probar cámara y GPS conviene un **dispositivo físico**: el emulador de Android no siempre entrega cámara ni fix de GPS reales (la galería sirve como alternativa).
- Para E2E: Android SDK con un emulador, JDK 17+ y un APK compilado (Appium no puede controlar Expo Go). Ver [`e2e/README.md`](e2e/README.md).

## Puesta en marcha

```bash
yarn install
cp .env.example .env   # completar URL y anon key de Supabase
yarn start
```

Backend (una sola vez): crear un proyecto en Supabase, ejecutar [`supabase/schema.sql`](supabase/schema.sql) en el SQL editor (tabla `tasks` + RLS) y copiar la URL y la *anon key* a `.env`.

| Variable | Uso |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Auth (`/auth/v1`) y sincronización (`/rest/v1/tasks`); debe ser HTTPS |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Clave pública; la seguridad la da RLS. **Nunca** la `service_role` |
| `EXPO_PUBLIC_IMPORT_URL` | API externa para "Importar" (por defecto JSONPlaceholder `/todos`) |

Escanea el código QR con Expo Go:

1. Regístrate con email + contraseña (mínimo 8 caracteres) o inicia sesión.
2. Agrega una tarea: "📷 Cámara" o "🖼️ Galería" (los permisos se piden recién en ese momento). La ubicación se captura al guardar.
3. "☁️ Sincronizar" sube las tareas pendientes; "⬇️ Importar" trae tareas de la API externa sin duplicarlas.
4. "Cerrar sesión" revoca el token y vuelve al login.

```bash
yarn android   # abre en emulador/dispositivo Android
yarn ios       # abre en simulador iOS (requiere macOS)
```

## Calidad

```bash
yarn tsc --noEmit                                                                 # tipos
yarn jest                                                                         # tests unitarios y de componente
yarn expo export --platform android --output-dir /tmp/check && rm -rf /tmp/check  # smoke bundle (Metro)
```

No hay ESLint configurado en el proyecto.

| Suite | Cubre | Mock clave |
|---|---|---|
| `auth.test.ts` | login/registro con Supabase, errores genéricos, validación previa, refresco de token, sesión expirada, logout sin red | `fetch`, `expo-secure-store` |
| `storage.test.ts` | aislamiento por usuario, cifrado AES-GCM en reposo, detección de manipulación, migración de EV2, orden de escrituras | AES real de Node, `AsyncStorage` |
| `sync.test.ts` | upsert de pendientes, errores de red/servidor, importación con mapeo, deduplicación, sanitización, HTTPS obligatorio, timeout | `fetch` |
| `location.test.ts` | permiso denegado, precisión aceptable/baja, error de hardware, coordenadas `(0,0)` | `expo-location` |
| `photos.test.ts` | cámara/galería, denegado vs. bloqueado, cancelación, copia persistente comprimida, fallo de filesystem | `expo-image-picker`, `expo-file-system` |
| `TaskForm.test.tsx` | URI de la foto y GPS adjuntos a la tarea, "Abrir ajustes", cancelación, GPS denegado | `photos`, `location` |
| `App.test.tsx` | login/logout, estados de sincronización (synced / error sin conexión) | `auth`, `storage`, `sync` |

### Pruebas E2E (Appium + WebdriverIO)

Proyecto Yarn independiente en `e2e/`, para que Appium no entre al bundle de la app:

```bash
cd e2e && yarn install && yarn drivers   # instala UiAutomator2
APP_PATH=../android/app/build/outputs/apk/release/app-release.apk \
E2E_EMAIL=tester@example.com E2E_PASSWORD='********' yarn test
```

| Spec | Valida |
|---|---|
| `specs/tasks.e2e.ts` → GPS | Ubicación simulada con `driver.setGeoLocation`; la tarea se crea y muestra coordenadas y estado `pendiente` |
| `specs/tasks.e2e.ts` → Cámara | Abre la cámara del sistema, toma la foto, aparece la vista previa y la tarea se guarda |
| `specs/tasks.e2e.ts` → Sync | "Sincronizar" deja `0 pendientes` y no muestra errores |

Los permisos se conceden automáticamente (`autoGrantPermissions`); los casos de permiso denegado se cubren en Jest. Las specs están configuradas pero **todavía no se ejecutan contra un emulador** (ver `docs/6_CIERRE.md`).

### Seguridad

La auditoría de dependencias (`yarn npm audit`), permisos nativos, secretos y almacenamiento local, con 12 escenarios de pentest y sus mitigaciones, está en [`SECURITY_AUDIT.md`](SECURITY_AUDIT.md).

### QA manual

1. Registrar un usuario y crear una tarea con foto y ubicación: se ven las coordenadas y la precisión.
2. Cerrar la app por completo (no solo dejarla en segundo plano) y reabrir: la sesión, la foto y la ubicación siguen ahí.
3. "Sincronizar" con conexión: la tarea pasa a `☁️ sincronizada`. En modo avión: aparece "Sin conexión con el servidor." y queda `⏳ pendiente`.
4. "Importar" dos veces seguidas: la segunda vez dice "No hay tareas nuevas para importar."
5. Cerrar sesión y entrar con otra cuenta: solo se ven las tareas de esa cuenta.
6. Denegar o bloquear la cámara: aparece "Permiso requerido" → "Abrir ajustes", sin crash. Elegir una foto de la galería funciona.
7. Denegar la ubicación: la tarea se crea con el badge "sin ubicación".

## Estructura

```
App.tsx               # pantalla principal: sesión, lista, sincronizar/importar y formulario
src/theme.ts          # paleta de colores pastel compartida
src/types.ts          # tipos User, Task (syncStatus, externalId), TaskLocation
src/config.ts         # variables EXPO_PUBLIC_* (URL de Supabase, anon key, URL de importación)
src/api.ts            # fetch JSON: solo HTTPS, timeout, ApiError
src/auth.ts           # login/registro/logout con Supabase Auth, refresco de token en SecureStore
src/crypto.ts         # AES-256-GCM con una clave por usuario (expo-crypto + SecureStore)
src/storage.ts        # tareas cifradas en AsyncStorage, por usuario, con migración desde EV2
src/sync.ts           # subida de pendientes, borrado remoto e importación externa sin duplicados
src/sanitize.ts       # limpieza de texto y validación de email
src/permissions.ts    # alerta "Permiso requerido" con el botón "Abrir ajustes"
src/photos.ts         # cámara o galería (expo-image-picker) + copia persistente (expo-file-system)
src/location.ts       # GPS (expo-location) con timeout y validación de precisión
src/LoginScreen.tsx   # login/registro con email
src/TaskForm.tsx      # formulario de alta/edición (foto, GPS en el alta)
src/TaskItem.tsx      # tarjeta: miniatura, ubicación con coordenadas, estado de sincronización
__tests__/            # Jest: auth, storage, sync, photos, location, TaskForm, App
test-utils/           # mocks nativos deterministas (AES real de Node, SecureStore en memoria)
e2e/                  # Appium + WebdriverIO (proyecto Yarn aparte)
supabase/schema.sql   # tabla tasks + políticas RLS
.env.example          # variables de entorno (copiar a .env, que no se versiona)
SECURITY_AUDIT.md     # auditoría de seguridad y pentest
docs/                 # documentación de producto y decisiones técnicas
```

Sin librería de navegación: solo dos pantallas (login y lista de tareas), resueltas con el mismo patrón condicional que ya usaba `App.tsx` — agregar `react-navigation`/`expo-router` sería sobre-ingeniería para dos vistas (ver [`docs/3_STACK.md`](docs/3_STACK.md)).

## Documentación

| Documento | Contenido |
|---|---|
| [`1_BRIEF.md`](docs/1_BRIEF.md) | Objetivo, alcance, fuera de alcance y criterios de éxito |
| [`2_DOMAIN.md`](docs/2_DOMAIN.md) | Entidades (`User`, `Task`, `TaskLocation`) y reglas de negocio |
| [`3_STACK.md`](docs/3_STACK.md) | Stack heredado, justificación de cada paquete nuevo y configuración nativa |
| [`4_DESIGN.md`](docs/4_DESIGN.md) | Diagramas de componentes y flujos (login, alta de tarea con foto + GPS) |
| [`5_MVP.md`](docs/5_MVP.md) | Historias de usuario, criterios de aceptación y matriz de estados de permisos |
| [`6_CIERRE.md`](docs/6_CIERRE.md) | Estrategia de verificación, checklist de cierre, riesgos, trabajo futuro y bitácora de EV3 |
| [`SECURITY_AUDIT.md`](SECURITY_AUDIT.md) | Auditoría de dependencias, permisos, secretos y almacenamiento; escenarios de pentest |
| [`e2e/README.md`](e2e/README.md) | Cómo compilar el APK y ejecutar las pruebas Appium |
| [`AGENTS.md`](AGENTS.md) | Instrucciones y convenciones para cualquier agente de código (stack, estructura, decisiones, verificación, git) |
| [`CLAUDE.md`](CLAUDE.md) | Punto de entrada de Claude Code: importa `AGENTS.md` y agrega reglas propias del arnés |
| [`.claude/settings.json`](.claude/settings.json) | Permisos compartidos de Claude Code (comandos de verificación permitidos, lectura de `.env` bloqueada) |
| [`.claude/skills/efficiency/SKILL.md`](.claude/skills/efficiency/SKILL.md) | Skill de uso eficiente de contexto (lecturas acotadas, diffs mínimos, salidas filtradas) |

## Desarrollo asistido por IA

EV1 y EV2 se desarrollaron con el arnés **OMP** (`.omp/AGENTS.md`). Desde EV3 se usa **Claude Code**: las convenciones de OMP se fusionaron en [`AGENTS.md`](AGENTS.md), [`CLAUDE.md`](CLAUDE.md) lo importa y agrega lo propio del arnés, y `.claude/` versiona solo los permisos compartidos y las skills (las notas personales y `settings.local.json` siguen ignorados por git).

### Por qué los prompts y skills están en inglés

Los archivos que lee el agente (`AGENTS.md`, `CLAUDE.md`, `SKILL.md`), el código, los comentarios y los commits están en **inglés**. La interfaz, este README, `docs/` y `SECURITY_AUDIT.md` siguen en **español**, porque los leen los usuarios y el evaluador.

| Motivo | Detalle |
|---|---|
| Costo de contexto | Estos archivos se cargan en **cada** sesión y cada tarea. Los tokenizadores de los modelos están optimizados para inglés: el mismo texto en español suele ocupar más tokens, lo que deja menos espacio para el código y encarece cada interacción. |
| Precisión de las instrucciones | Los términos técnicos (*hook*, *mock*, *lockfile*, *just-in-time*, *RLS*) se usan en inglés sin traducciones ambiguas, y los modelos siguen las instrucciones de forma más consistente en el idioma en que se entrenaron mayoritariamente. |
| Coherencia con el código | Identificadores, APIs de Expo/React Native, mensajes de error de las herramientas y commits ya están en inglés: así el agente no mezcla idiomas al escribir código o mensajes de commit. |
| Portabilidad | `AGENTS.md` es un estándar abierto que leen distintos agentes; en inglés lo puede usar cualquier herramienta o colaborador sin traducción. |

La regla queda escrita en `AGENTS.md` y `CLAUDE.md`, para que cualquier agente mantenga en español los textos visibles para el usuario.

## Demostración de la Aplicación

Capturas de EV3 tomadas en un Android físico con Expo Go, conectado a Supabase.

| | |
|---|---|
| <img src="docs/screenshots/01-login.png" width="230" /> | <img src="docs/screenshots/02-login-input-datos.png" width="230" /> |
| 01 — Login con email y contraseña; enlace para crear cuenta | 02 — Credenciales completadas, con la contraseña visible mediante "Mostrar" |
| <img src="docs/screenshots/03-login-error-credenciales.png" width="230" /> | <img src="docs/screenshots/04-registro-cuenta.png" width="230" /> |
| 03 — Error "Correo o contraseña incorrectos" al entrar con una cuenta que aún no existe | 04 — Modo "Crear cuenta": registro del usuario en Supabase Auth |
| <img src="docs/screenshots/05-vista-previa-captura-foto.png" width="230" /> | <img src="docs/screenshots/06-registro-nueva-tarea-con-foto.png" width="230" /> |
| 05 — Cámara nativa: vista previa de la foto antes de confirmarla | 06 — Formulario con la foto adjunta (miniatura y botón "Cambiar") |
| <img src="docs/screenshots/07-tarea-pendiente-sincronizar.png" width="230" /> | <img src="docs/screenshots/08-tareas-sincronizadas.png" width="230" /> |
| 07 — Tarea guardada con foto y ubicación GPS (lat/lng, ±precisión, hora), en estado ⏳ pendiente | 08 — Tras "Sincronizar": 0 pendientes, tareas ☁️ sincronizadas y una con "ubicación poco precisa" (>50 m) |
| <img src="docs/screenshots/09-aislamiento-otro-usuario.png" width="230" /> | <img src="docs/screenshots/10-importacion-tareas.png" width="230" /> |
| 09 — Otro usuario solo ve sus propias tareas (aislamiento por usuario) | 10 — "Importar": 10 tareas traídas de la API externa, pendientes de sincronizar |

## Limitaciones

- Borrar una tarea sin conexión no la elimina en el servidor (el borrado remoto es *best effort*).
- Las fotos no se suben al servidor (solo los metadatos) y se guardan sin cifrar dentro del sandbox de la app.
- La sincronización solo sube cambios: no descarga tareas creadas en otro dispositivo.
- No hay recuperación de contraseña desde la app, OAuth/SSO ni certificate pinning.
- Una foto por tarea, sin recorte.
- La ubicación se guarda como coordenadas: no hay mapa embebido.
- Umbral de precisión GPS (50 m) fijo en `location.ts`, no configurable desde la UI.
