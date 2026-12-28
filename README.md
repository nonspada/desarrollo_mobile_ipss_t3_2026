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
![Jest 145 tests](https://img.shields.io/badge/Jest-145_tests-C21325?logo=jest&logoColor=white)
![Pentest 18/18](https://img.shields.io/badge/Pentest-18%2F18-0F766E)

<img src="docs/screenshots/mobile-auth0-login.png" width="200" alt="Inicio de sesión en Expo Go con correo y la opción Continuar con Auth0" />&nbsp;&nbsp;
<img src="docs/screenshots/mobile-events-md3.png" width="200" alt="Lista de eventos con Material Design 3 en el móvil" />&nbsp;&nbsp;
<img src="docs/screenshots/web-events-md3.png" width="360" alt="Lista de eventos en Expo Web con diseño responsivo" />

</div>

| | |
|---|---|
| **Evaluación** | Examen Transversal|
| **Alumno** | Patricio Aliste Salas |
| **Profesor** | Boris Belmar Muñoz |

## Contenido

[Funcionalidades](#funcionalidades) · [Demostración](#demostración) · [Arquitectura](#arquitectura) ([comparación de frameworks](#comparación-de-frameworks), [patrones de diseño](#patrones-de-diseño-aplicados), [cómo funciona por debajo](#cómo-funciona-el-framework-por-debajo)) · [Puesta en marcha](#puesta-en-marcha) · [Seguridad](#seguridad) · [Calidad y pruebas](#calidad-y-pruebas) · [Estructura](#estructura) · [Documentación](#documentación) · [Desarrollo asistido por IA](#desarrollo-asistido-por-ia) · [Limitaciones](#limitaciones)

---

## Funcionalidades

| | Funcionalidad | Detalle |
|---|---|---|
| 🔑 | **Auth0 (OIDC)** | "Continuar con Auth0": Universal Login con Authorization Code + PKCE. Tokens en SecureStore, refresco con rotación, cancelación y errores manejados. Cerrar sesión revoca el refresh token y cada inicio pide credenciales (`prompt=login`); en la web además se cierra la sesión de Auth0. |
| 🔐 | **Cuenta con correo** | Registro e inicio de sesión con email en Supabase Auth (se mantiene junto a Auth0). La sesión se renueva sola; si no se puede renovar, se cierra. |
| 📅 | **Eventos (CRUD remoto)** | Lista con pull-to-refresh, detalle, formulario validado para crear y editar (fecha y hora con el selector nativo: calendario y reloj Material en Android, ruleta en iOS, `datetime-local` en web), y eliminación con confirmación, todo contra Supabase. Estados de carga, vacío y error de red. |
| 🌐 | **Móvil + Expo Web** | La misma app corre en Expo Go / emulador y en el navegador (`yarn web`), con columna centrada de 720 px en pantallas anchas y alternativas web para lo que es solo nativo. |
| ♿ | **Material Design 3 y accesibilidad** | Tokens MD3 con dirección visual propia ("libreta de campo": verde de carta, tipografía Atkinson Hyperlegible y un "sello" con lugar, precisión y hora en cada tarjeta), áreas táctiles de 48 dp, contraste AA, roles, etiquetas, estados y anuncios *live* para lectores de pantalla. |
| 📝 | **Tareas** | La lista aparece primero; "Agregar nueva tarea" abre el formulario (igual que en Eventos). Crear con título, descripción, foto y ubicación; editar título, descripción y foto; eliminar con confirmación. |
| 📷 | **Cámara y galería** | Foto con la cámara nativa o desde la galería. Se comprime y se copia al almacenamiento permanente de la app. |
| 📍 | **GPS** | Latitud, longitud, precisión y hora al guardar la tarea, con timeout de 8 s. |
| 🛂 | **Permisos just-in-time** | Cámara, galería y ubicación se piden al usarlas. Si se deniegan o bloquean: alerta "Permiso requerido" con **"Abrir ajustes"**, y la tarea se crea igual. |
| ☁️ | **Sincronización REST** | "Sincronizar" sube las tareas pendientes. Cada tarea indica `☁️ sincronizada` o `⏳ pendiente`, con contador y mensaje si falla la red. |
| ⬇️ | **Importación externa** | "Importar" trae tareas de una API REST configurable (por defecto JSONPlaceholder) sin duplicar las ya importadas. |
| 🛡️ | **Protección de datos** | Tareas cifradas con AES-256-GCM (clave por usuario en Keystore/Keychain), tokens en `expo-secure-store`, solo HTTPS, entradas sanitizadas y límites de uso en el servidor. |

> [!NOTE]
> La app funciona sin conexión: las tareas se guardan cifradas en el dispositivo y quedan `pending` hasta la próxima sincronización.

## Demostración

### Video

[![Video de demostración de MyToDos en YouTube](https://img.youtube.com/vi/A6aujhA5bhQ/hqdefault.jpg)](https://youtu.be/A6aujhA5bhQ)

Recorrido completo por la app en el móvil y en el navegador: inicio de sesión, tareas con cámara y GPS, sincronización y CRUD de eventos.

### Capturas

Recorrido por la app en el orden en que se usa. Las capturas están en [`docs/screenshots/`](docs/screenshots/).

#### Móvil · Android 16 · Expo Go (1080×2400)

**Inicio de sesión y tareas**

<table>
<tr>
<td align="center" valign="top"><img src="docs/screenshots/mobile-auth0-login.png" width="180" alt="Pantalla de inicio de sesión en el móvil con correo y contraseña arriba, botón Entrar y, debajo, Continuar con Auth0" /><br /><sub><b>1. Login: correo arriba y Auth0 como alternativa</b></sub></td>
<td align="center" valign="top"><img src="docs/screenshots/mobile-tasks-empty.png" width="180" alt="Pestaña Tareas vacía con el contador en cero y el botón Agregar nueva tarea" /><br /><sub><b>2. Lista vacía con «Agregar nueva tarea»</b></sub></td>
<td align="center" valign="top"><img src="docs/screenshots/mobile-task-form.png" width="180" alt="Formulario Nueva tarea con título, descripción, botones Cámara y Galería, Cancelar y Agregar tarea deshabilitado" /><br /><sub><b>3. Formulario «Nueva tarea»</b></sub></td>
<td align="center" valign="top"><img src="docs/screenshots/mobile-location-permission.png" width="180" alt="Diálogo de Android que pide permiso de ubicación a Expo Go al guardar la tarea" /><br /><sub><b>4. Permiso de ubicación pedido al guardar</b></sub></td>
</tr>
<tr>
<td align="center" valign="top"><img src="docs/screenshots/mobile-task-created.png" width="180" alt="Lista con una tarea recién creada, aviso Tarea agregada y estado pendiente de sincronizar; coordenadas censuradas" /><br /><sub><b>5. Tarea creada con ubicación y aviso</b></sub></td>
<td align="center" valign="top"><img src="docs/screenshots/mobile-tasks-pending.png" width="180" alt="Dos tareas con riel ámbar y estado pendiente de sincronizar; contador 2 pendientes; coordenadas censuradas" /><br /><sub><b>6. Dos tareas pendientes de sincronizar</b></sub></td>
<td align="center" valign="top"><img src="docs/screenshots/mobile-tasks-synced.png" width="180" alt="Las dos tareas con riel verde y estado sincronizada tras pulsar Sincronizar; contador 0 pendientes; coordenadas censuradas" /><br /><sub><b>7. Tras «Sincronizar»: 0 pendientes</b></sub></td>
<td align="center" valign="top"><img src="docs/screenshots/mobile-task-delete-confirm.png" width="180" alt="Diálogo Eliminar tarea con las opciones Cancelar y Eliminar sobre la lista" /><br /><sub><b>8. Confirmación antes de eliminar</b></sub></td>
</tr>
</table>

**Cámara**

<table>
<tr>
<td align="center" valign="top"><img src="docs/screenshots/mobile-camera-capture.png" width="180" alt="Cámara nativa de Android abierta desde el botón Cámara del formulario; parte inferior difuminada" /><br /><sub><b>9. Cámara nativa abierta desde el formulario</b></sub></td>
<td align="center" valign="top"><img src="docs/screenshots/mobile-camera-preview.png" width="180" alt="Vista previa de la foto tomada antes de confirmarla; parte inferior difuminada" /><br /><sub><b>10. Vista previa antes de confirmar</b></sub></td>
<td align="center" valign="top"><img src="docs/screenshots/mobile-task-photo.png" width="180" alt="Tarea con miniatura de la foto adjunta, ubicación poco precisa de ±100 m y estado pendiente; coordenadas censuradas" /><br /><sub><b>11. Tarea con foto y ubicación poco precisa</b></sub></td>
</tr>
</table>

**Eventos**

<table>
<tr>
<td align="center" valign="top"><img src="docs/screenshots/mobile-events-md3.png" width="180" alt="Lista de eventos en el móvil con bloque de día y chips Realizado en verde, Cancelado en rojo tachado y Programado en ámbar" /><br /><sub><b>12. Eventos con los tres estados</b></sub></td>
<td align="center" valign="top"><img src="docs/screenshots/mobile-event-detail.png" width="180" alt="Detalle del evento Dune: Part Three con fecha, estado Realizado, lugar y fecha de actualización, y botones Editar y Eliminar" /><br /><sub><b>13. Detalle de un evento realizado</b></sub></td>
<td align="center" valign="top"><img src="docs/screenshots/mobile-event-edit-datetime.png" width="180" alt="Formulario Editar evento con la fecha y la hora en dos campos del selector nativo y el estado Programado" /><br /><sub><b>14. Editar con el selector de fecha y hora</b></sub></td>
<td align="center" valign="top"><img src="docs/screenshots/mobile-event-detail-scheduled.png" width="180" alt="Detalle de un evento programado con descripción y fecha de actualización" /><br /><sub><b>15. Detalle de un evento programado</b></sub></td>
</tr>
</table>

#### Navegador · Expo Web · Firefox en Linux (ventana de 1918×923)

<table>
<tr>
<td align="center" valign="top"><img src="docs/screenshots/web-login.png" width="400" alt="Pantalla de inicio de sesión en el navegador, centrada en una tarjeta sobre un escritorio ancho" /><br /><sub><b>16. Login en el navegador</b></sub></td>
<td align="center" valign="top"><img src="docs/screenshots/web-login-filled.png" width="400" alt="Login en el navegador con un correo de prueba y la contraseña enmascarada; el botón Entrar ya está habilitado" /><br /><sub><b>17. Login con datos: «Entrar» se habilita</b></sub></td>
</tr>
<tr>
<td align="center" valign="top"><img src="docs/screenshots/web-tasks-imported.png" width="400" alt="Pestaña Tareas en el navegador con cuatro tareas importadas pendientes de sincronizar en la columna de 720 píxeles" /><br /><sub><b>18. Tareas importadas desde la API externa</b></sub></td>
<td align="center" valign="top"><img src="docs/screenshots/web-events-md3.png" width="400" alt="Lista de eventos en el navegador centrada en una columna de 720 píxeles con los chips Realizado, Programado y Cancelado" /><br /><sub><b>19. Eventos en Expo Web (columna de 720 px)</b></sub></td>
</tr>
<tr>
<td align="center" valign="top"><img src="docs/screenshots/web-event-detail-image.png" width="400" alt="Detalle de un evento cancelado con la imagen cargada desde su URL" /><br /><sub><b>20. Detalle con imagen desde URL</b></sub></td>
<td align="center" valign="top"><img src="docs/screenshots/web-event-edit.png" width="400" alt="Formulario Editar evento en el navegador con el campo de fecha y hora del navegador" /><br /><sub><b>21. Editar evento</b></sub></td>
</tr>
<tr>
<td align="center" valign="top"><img src="docs/screenshots/web-event-form-new.png" width="400" alt="Formulario Nuevo evento vacío en el navegador" /><br /><sub><b>22. Formulario «Nuevo evento»</b></sub></td>
<td align="center" valign="top"><img src="docs/screenshots/web-event-form-filled.png" width="400" alt="Formulario Nuevo evento con título, fecha y hora, descripción y lugar completados" /><br /><sub><b>23. Formulario completo</b></sub></td>
</tr>
<tr>
<td align="center" valign="top"><img src="docs/screenshots/web-event-created.png" width="400" alt="Detalle del evento recién creado con el aviso Evento creado" /><br /><sub><b>24. Evento creado</b></sub></td>
<td align="center" valign="top"><img src="docs/screenshots/web-events-updated.png" width="400" alt="Lista con cuatro eventos tras crear uno nuevo, con el aviso Evento creado" /><br /><sub><b>25. Lista actualizada</b></sub></td>
</tr>
<tr>
<td align="center" valign="top"><img src="docs/screenshots/web-event-form-a11y.png" width="400" alt="Formulario Nuevo evento con el aviso Revisa 2 campos marcados y errores en rojo bajo Título y Fecha y hora" /><br /><sub><b>26. Validación accesible: errores por campo</b></sub></td>
</tr>
</table>

#### Pruebas · Terminal Linux

<table>
<tr>
<td align="center" valign="top"><img src="docs/screenshots/yarn-jest-pass.png" width="480" alt="Terminal con yarn jest --silent: 13 suites y 145 pruebas aprobadas" /><br /><sub><b>27. yarn jest: 13 suites, 145 tests en verde</b></sub></td>
</tr>
</table>

## Arquitectura

```mermaid
flowchart LR
    subgraph Dispositivo
        UI["App.tsx (pestañas Tareas/Eventos)<br/>LoginScreen · TaskForm · TaskItem · EventsScreen"]
        subgraph Servicios["Servicios (src/)"]
            PER["photos.ts · location.ts"]
            AU["auth.ts<br/>adaptador de sesión"]
            AU0["auth0.ts<br/>PKCE"]
            EV["events.ts<br/>CRUD de eventos"]
            SY["sync.ts<br/>subida e importación"]
            ST["storage.ts<br/>tareas por usuario"]
            CR["crypto.ts<br/>AES-256-GCM"]
            SEC["secureStore.ts<br/>móvil o web"]
            API["api.ts<br/>fetch · solo HTTPS"]
        end
        HW["Cámara / Galería / GPS"]
        LS[("AsyncStorage<br/>tareas cifradas AES-256-GCM")]
        SS[("SecureStore (móvil)<br/>Web Storage (web)<br/>tokens + clave por usuario")]
    end
    subgraph Supabase
        AUTH["Auth<br/>/auth/v1 (JWT)"]
        REST["PostgREST<br/>/rest/v1/tasks · /rest/v1/events"]
        DB[("Postgres<br/>RLS + límites de uso")]
    end
    EXT["API externa<br/>(JSONPlaceholder)"]
    A0["Auth0<br/>Universal Login (PKCE)"]

    UI --> PER --> HW
    UI --> AU
    UI --> EV
    UI --> SY
    UI --> ST
    AU --> AU0
    AU --> SEC
    AU --> API
    EV --> API
    SY --> API
    ST --> CR --> SEC --> SS
    ST --> LS
    API -- "HTTPS · sesión" --> AUTH
    API -- "HTTPS · tareas y eventos" --> REST --> DB
    API -- "HTTPS · importación" --> EXT
    AU0 -- "HTTPS · OIDC" --> A0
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

La app no usa librerías de red ni de cifrado de terceros: la red usa `fetch` y el cifrado usa `expo-crypto`. Auth0 usa `expo-auth-session` y `expo-web-browser`, que funcionan en Expo Go, y Expo Web usa `react-native-web`. La tipografía es Atkinson Hyperlegible (`expo-font` + `@expo-google-fonts`), creada por el Braille Institute para personas con baja visión. MD3 se implementa con tokens propios, sin `react-native-paper`. Detalle en [`docs/3_STACK.md`](docs/3_STACK.md).

</details>

### Comparación de frameworks

| Framework | Fortalezas | Debilidades |
|---|---|---|
| **React Native + Expo** | Un solo código TypeScript para Android, iOS y web; componentes nativos reales; SDK con cámara, GPS y almacenamiento seguro; recarga rápida y pruebas en Expo Go sin compilar | Expo Go solo incluye los módulos nativos de su SDK (otros exigen un *development build*); actualizar el SDK obliga a alinear versiones; la web necesita alternativas para lo que es solo nativo |
| **Flutter** | Interfaz idéntica en todas las plataformas gracias a su propio motor de renderizado; animaciones fluidas; buen tooling | Exige aprender Dart; dibuja sus propios widgets en vez de usar los del sistema; en web la descarga inicial es más pesada y se integra menos con el DOM |
| **Ionic / Capacitor** | Reutiliza HTML, CSS y JavaScript; muy buena opción si ya existe una app web; acceso nativo mediante plugins | La interfaz corre en un WebView: menor rendimiento en listas o animaciones exigentes y sensación menos nativa |
| **Nativo (Kotlin / Swift)** | Máximo rendimiento; acceso inmediato y completo a las API del sistema; herramientas oficiales | Dos códigos, dos lenguajes y más costo de desarrollo y mantenimiento; no cubre la web con el mismo código |

React Native + Expo es la opción que mejor calza con este proyecto: una sola base TypeScript corre en Android, iOS y Expo Web, y el SDK de Expo resuelve cámara, GPS, almacenamiento seguro y login sin mantener proyectos nativos.

### Patrones de diseño aplicados

#### 1. Adapter (adaptador de sesión)

- **Dónde:** [`src/auth.ts`](src/auth.ts) (`Session`, `toSession`, `loginWithAuth0`, `getAccessToken`, `restoreSession`, `logout`), que envuelve a [`src/auth0.ts`](src/auth0.ts) (`authorize`, `refresh`).
- **Problema que resuelve:** Supabase Auth y Auth0 entregan, renuevan y revocan los tokens de forma distinta.
- **Beneficio:** ambos se convierten a una misma `Session`. `App.tsx` pide un token con `getAccessToken()` sin saber qué proveedor lo emitió, y las reglas de renovación y cierre de sesión quedan en un solo lugar, probado en `__tests__/auth.test.ts` y `__tests__/auth0.test.ts`.

#### 2. Service / Repository (capa de acceso a datos)

- **Dónde:** [`src/events.ts`](src/events.ts) (`listEvents`, `getEvent`, `createEvent`, `updateEvent`, `deleteEvent`, `mapError`), sobre `requestJson` de [`src/api.ts`](src/api.ts); y [`src/storage.ts`](src/storage.ts) (`getTasks`, `saveTasks`).
- **Problema que resuelve:** evita que las pantallas conozcan las rutas de PostgREST, los códigos de error HTTP o el cifrado de las tareas.
- **Beneficio:** `EventsScreen` trabaja con `EventItem` y errores estables, y `App.tsx` con `Task[]` ya descifradas. Las pruebas de interfaz (`__tests__/EventsScreen.test.tsx`, `__tests__/App.test.tsx`) reemplazan estos módulos por mocks y corren sin red.

#### 3. Strategy / Fallback por plataforma

- **Dónde:** [`src/secureStore.ts`](src/secureStore.ts) (`getItem`, `setItem`, `deleteItem`), [`src/webAlert.ts`](src/webAlert.ts) (`webAlert`) y [`src/DateTimeField.tsx`](src/DateTimeField.tsx) / [`src/DateTimeField.web.tsx`](src/DateTimeField.web.tsx).
- **Problema que resuelve:** el navegador no tiene Keystore/Keychain, `react-native-web` no implementa `Alert.alert` y el selector de fecha nativo no existe en web.
- **Beneficio:** la interfaz es la misma y cambia la implementación: por `Platform.OS` en los dos primeros casos, y por la extensión `.web.tsx`, que Metro elige al empaquetar, en el tercero. El resto del código no se llena de condiciones por plataforma. Las alternativas de almacenamiento y alertas se prueban en `__tests__/web.test.ts`. En web el almacenamiento es menos seguro (ver [Limitaciones](#limitaciones)).

### Cómo funciona el framework por debajo

**Componentes y Expo.** La interfaz se declara con primitivas como `View`, `Text` o `TextInput`: el código describe qué mostrar y React calcula los cambios. En Android e iOS, React Native convierte esas primitivas en vistas nativas del sistema; en el navegador, `react-native-web` las convierte en elementos del DOM. Expo agrega lo que rodea a ese núcleo: módulos con una API común en TypeScript (`expo-image-picker`, `expo-location`, `expo-secure-store`, `expo-auth-session`), el empaquetado con Metro, la ejecución en Expo Go o en web, y la configuración de permisos e íconos en `app.json`. Por eso el repositorio no necesita mantener carpetas `android/` ni `ios/`.

**Estado.** Cada componente guarda sus datos en `state`; al llamar a un *setter*, React vuelve a ejecutar el componente, compara el resultado con el anterior y actualiza solo lo que cambió. En `App.tsx`, `currentUser` decide si se ve el login o la app, `tasks` alimenta la lista, y `networkBusy` y `networkError` reflejan la sincronización. `EventsScreen.tsx` hace lo mismo con `items`, `loading`, `refreshing` y `error`. El estado compartido vive en `App.tsx` y baja por *props*: con dos pantallas principales no hizo falta usar Context ni una librería de estado global.

**Hooks.** Son las funciones que conectan un componente con el estado y el ciclo de vida de React. `useState` guarda los datos anteriores; `useEffect` ejecuta efectos secundarios, como restaurar la sesión al abrir la app o cargar los eventos al entrar en la pestaña. En `EventsScreen.tsx`, `useCallback` mantiene estables `withToken` y `load`, y `useRef` (`getTokenRef`) conserva la versión más reciente de `getToken` para que la carga inicial no se repita en cada render. También se usan `useId`, que asocia el mensaje de error al campo de fecha en web, y `useFonts` de `expo-font`, que carga la tipografía sin bloquear la interfaz. El proyecto no define hooks propios: la lógica reutilizable está en los módulos de `src/`, que se prueban sin renderizar componentes.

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

### 4. Auth0 y Eventos

La configuración de Auth0 (app Native, callback `exp://<IP>:8081/--/auth` y `mytodos://auth`, API con *audience*, Action `role=authenticated`), la integración Third-Party Auth de Supabase y los scripts `auth0_migration.sql` y `events_schema.sql` se explican paso a paso en [`docs/SETUP_AUTH0_EVENTOS.md`](docs/SETUP_AUTH0_EVENTOS.md). Para Expo Web se usa una segunda aplicación de Auth0 de tipo *Single Page Application* (callback y logout `http://localhost:8081/auth`, origen `http://localhost:8081`), cuyo Client ID va en `EXPO_PUBLIC_AUTH0_WEB_CLIENT_ID` (ver [§2.1](docs/SETUP_AUTH0_EVENTOS.md#21-auth0-en-expo-web-aplicación-spa)). El contrato de la API de eventos está en [`docs/EVENTS_API.md`](docs/EVENTS_API.md).

| Variable | Uso |
|---|---|
| `EXPO_PUBLIC_AUTH0_DOMAIN` | Tenant de Auth0, sin `https://` |
| `EXPO_PUBLIC_AUTH0_CLIENT_ID` | Client ID de la aplicación Native (sin secret) |
| `EXPO_PUBLIC_AUTH0_AUDIENCE` | Identificador de la API de Auth0; necesario para que Supabase acepte el token |

## Seguridad

| Capa | Medida |
|---|---|
| Autenticación | Auth0 (Authorization Code + PKCE, refresh con rotación, revocación al salir) o Supabase Auth; refresco automático y cierre forzado si el refresh es rechazado |
| Datos en el dispositivo | AES-256-GCM con una clave por usuario; tokens y claves solo en `expo-secure-store`; `allowBackup=false`. En web, la sesión en `sessionStorage` (se borra al cerrar la pestaña) y la clave en `localStorage` |
| Red | Solo HTTPS (`INSECURE_URL` si no), timeout de 10 s, sin `service_role` en la app |
| Servidor | RLS por `owner_id` = `sub` verificado (Supabase o Auth0); sin acceso para usuarios anónimos; 500 tareas y 200 eventos por usuario, tamaño acotado por fila |
| Entradas | Texto sanitizado (caracteres de control, largo máximo 120/1000) e importación validada |
| Permisos nativos | Solicitados just-in-time; micrófono y overlay bloqueados |

> [!WARNING]
> El registro está abierto y la Publishable key va dentro de la app, así que cualquiera podría crear cuentas. Los límites acotan lo que guarda cada una, y en el plan Free no hay cobros extra (al llegar a 500 MB la base queda en solo lectura). Fuera de las demos conviene desactivar **"Allow new users to sign up"** en Supabase y revisar **Usage**.

La auditoría completa (dependencias, permisos, secretos, almacenamiento y **18 escenarios de pentest**, incluidos el aislamiento entre usuarios y los límites de uso de tareas y eventos probados contra Supabase con cuentas de correo y de Auth0) está en [`SECURITY_AUDIT.md`](SECURITY_AUDIT.md).

## Calidad y pruebas

```bash
yarn tsc --noEmit                                                                 # tipos
yarn jest                                                                         # 145 tests unitarios, de componente, accesibilidad y web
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
| `EventsScreen.test.tsx` | vacío, error + reintentar, pull-to-refresh, detalle, validación anunciada (fecha sin elegir), crear eligiendo fecha y hora, error del servidor, eliminar con confirmación | `events` |
| `DateTimeField.test.tsx` | diálogos Material de 24 h en Android (solo aplica al confirmar), ruleta de iOS con "Listo", `datetime-local` en web con `aria-invalid`, combinar fecha y hora | `@react-native-community/datetimepicker` |
| `web.test.ts` | `Platform.OS = 'web'`: `sessionStorage`/`localStorage` en vez de SecureStore, `Alert` → `window.confirm`, permisos sin "Abrir ajustes", foto sin filesystem, Client ID de Auth0 para web con respaldo al Native | `expo-secure-store`, `expo-file-system` |
| `a11y.test.tsx` | contraste WCAG AA de los roles MD3, 48 dp, roles, etiquetas y estados, errores de Auth0 como alerta, orden y énfasis del login, chips de estado distinguibles, pestañas protegidas, lista de tareas primero y formulario bajo demanda | `auth`, `storage`, `events`, `location` |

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

Resultado: **3/3 specs aprobadas** (≈1 min) con el APK de release en un emulador Pixel 7 con Android 15 (`google_apis`, x86_64, cámara `virtualscene`).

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
src/secureStore.ts    # SecureStore en móvil; sessionStorage (sesión) o localStorage (clave) en web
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
src/DateTimeField.tsx # selector nativo de fecha y hora (.web.tsx: input datetime-local)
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
| [`SETUP_AUTH0_EVENTOS.md`](docs/SETUP_AUTH0_EVENTOS.md) | Configuración de Auth0 y Supabase, variables, checklist MD3/accesibilidad y pruebas manuales |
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
- Los eventos solo existen en el servidor: sin conexión no se pueden ver ni editar.
- Al llegar al tope de 500 tareas, la sincronización se detiene (con su mensaje) hasta eliminar tareas; las nuevas quedan `pending`.
- En Expo Web no hay keystore: la sesión vive en `sessionStorage` (al cerrar la pestaña hay que volver a entrar) y la clave AES en `localStorage` junto a las tareas, así que en web el cifrado local casi no protege (riesgo 10). Las fotos quedan como `blob:` y no sobreviven a la recarga; el GPS depende del permiso del navegador.
- Una foto por tarea, sin recorte; la ubicación se muestra como coordenadas, sin mapa.
- Umbral de precisión GPS (50 m) fijo en `location.ts`, no configurable desde la UI.
