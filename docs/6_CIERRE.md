# 6. Cierre

## Estrategia de verificación

### Comandos obligatorios (de `AGENTS.md`, sin cambios)

```bash
yarn tsc --noEmit
yarn expo export --platform android --output-dir /tmp/check && rm -rf /tmp/check
```

Se ejecutan después de cada cambio de código. No se agrega un test runner nuevo a estos
comandos base; los tests corren aparte (`yarn jest`).

### Tests automatizados (nuevos)

Runner: `jest` + `jest-expo`. Ubicación: `__tests__/*.test.ts(x)`.

| Suite | Qué cubre | Mock clave |
|---|---|---|
| `auth.test.ts` | registro rechaza duplicado; login válido/ inválido; hash nunca igual a password plano; aislamiento: tareas de `storage.ts` filtradas por `ownerId` | `AsyncStorage` en memoria (mock), `expo-secure-store` mock |
| `photos.test.ts` | captura exitosa copia a `documentDirectory`; cancelación o permiso denegado devuelve `null` sin lanzar | `expo-image-picker` (`launchCameraAsync`, `requestCameraPermissionsAsync`) mockeado con casos: éxito, cancelado, denegado |
| `location.test.ts` | accuracy ≤ 50 → `granted`; accuracy > 50 → `low_accuracy`; permiso denegado → `denied`; excepción/timeout/coords `(0,0)` → `unavailable`; nunca lanza | `expo-location` (`requestForegroundPermissionsAsync`, `getCurrentPositionAsync`) mockeado con los 5 casos |

Regla de test: cada mock de permiso/captura se parametriza (no un solo happy path) para
que las ramas de la matriz de `5_MVP.md` queden cubiertas explícitamente.

### QA manual (Expo Go, no automatizable sin Detox/Maestro — fuera de alcance)

1. Registrar usuario A, crear tarea con foto + ubicación.
2. Cerrar la app por completo (no background), reabrir: foto y ubicación persisten.
3. Cerrar sesión, registrar usuario B: lista de tareas vacía.
4. Denegar permiso de cámara al crear tarea: se crea sin foto, sin crash.
5. Denegar permiso de ubicación al crear tarea: se crea con badge "sin ubicación".
6. Simular baja precisión (emulador con mock location de baja accuracy, o alejar GPS
   fix): badge "poco precisa" pero coordenadas guardadas.

## Checklist antes de dar por cerrada la iteración

- [ ] `yarn tsc --noEmit` sin errores.
- [ ] `yarn expo export --platform android` sin errores.
- [ ] `yarn jest` en verde (auth, photos, location).
- [ ] QA manual (6 pasos de arriba) ejecutado al menos una vez en Expo Go.
- [ ] `app.json` con plugins/permisos de `3_STACK.md` aplicados.
- [ ] `README.md` actualizado: nuevas dependencias, nuevo flujo de login, comando
      `yarn jest`.
- [ ] `AGENTS.md` actualizado si cambia la excepción de AsyncStorage o la
      estructura de `src/`.

## Riesgos y limitaciones conocidas

| Riesgo | Mitigación / nota |
|---|---|
| Expo Go puede no soportar `expo-image-picker`/`expo-location` con la misma fidelidad que un build standalone en todas las versiones de SDK | Verificar en Expo Go real antes de cerrar; si falla, requiere dev build (`expo-dev-client`) — decisión a tomar en ese momento, no preventiva |
| `AsyncStorage` no cifra contenido en disco | Solo guarda hash+salt de contraseña, nunca texto plano; credenciales de sesión van en `expo-secure-store` (sí cifrado) |
| Sin backend: perder el dispositivo = perder todos los usuarios/tareas/fotos | Documentado como alcance aceptado (ver `1_BRIEF.md`, fuera de alcance) |
| Umbral de precisión GPS (50 m) es arbitrario | Ajustable en un único punto (`location.ts`); no hardcodeado en UI |

## Trabajo futuro (explícitamente no incluido ahora)

- Backend/API + sincronización multi-dispositivo.
- Recuperación de contraseña / verificación de identidad.
- Biometría (`expo-local-authentication`) como segundo factor.
- Mapa embebido mostrando la ubicación de la tarea.
- Tests end-to-end con Detox/Maestro sobre Expo Go o dev build.

---

## Fase 2 — Periféricos, API REST, seguridad y E2E

| Hito | Estado | Commit |
|---|---|---|
| Cámara + galería como alternativa, foto también al editar, alerta "Abrir ajustes" en `denied`/`blocked`, detalle de coordenadas | ✅ | `72a44c7` |
| Auth con Supabase (JWT, refresh, cierre forzado al expirar), HTTPS obligatorio, sanitización | ✅ | `2977359` |
| Tareas cifradas en reposo con AES-256-GCM, una clave por usuario en SecureStore | ✅ | `1c3ba64` |
| Sincronización REST (`synced`/`pending`) + importación externa sin duplicados | ✅ | `1ec9084` |
| Tests de integración de `TaskForm` (URI adjunta, permiso bloqueado, GPS denegado) | ✅ | `462d1f1` |
| Appium + WebdriverIO (`e2e/`) | ✅ Configurado; ejecutado más tarde (ver Fase 3: 3/3) | `73b360c` |
| Auditoría de seguridad | ✅ Ver [`SECURITY_AUDIT.md`](../SECURITY_AUDIT.md) | — |
| Backend real: `grant` a `authenticated`, pentest RLS (P4) y límites de uso (P13) probados contra Supabase | ✅ | `4f7136b` · `a8a45b4` · límites: ver commit `feat(supabase)` |

**Decisiones:**
- Supabase por `fetch` (sin `supabase-js`): cero dependencias nuevas en la app. AES viene de `expo-crypto`, que ya estaba instalado.
- Se eliminó la cuenta local `admin/admin123` y el registro local: era una credencial por defecto conocida.
- Las fotos no se suben al servidor (su ruta es local al dispositivo); solo se sincronizan los metadatos.
- E2E en un proyecto Yarn separado para no contaminar el bundle ni el `node_modules` de la app.
- Límites de uso en la base (500 tareas por usuario, `location` ≤ 1 KB, `id` ≤ 64): el registro es abierto y la key va en la app, así que se acota lo que puede guardar cada cuenta.

**Verificación:** `yarn tsc --noEmit` ✅ · `yarn expo export --platform android` ✅ · `yarn jest` 47/47 ✅.

**Limitaciones nuevas:** borrado sin conexión no se propaga; fotos sin cifrar en disco; Expo Go no sirve para Appium (hace falta APK). Detalle en `SECURITY_AUDIT.md` §7.

---

## Fase 3 — Auth0, Eventos (CRUD remoto), Material Design 3 y Expo Web

| Hito | Estado | Commit |
|---|---|---|
| Auth0 Universal Login (Authorization Code + PKCE) con `expo-auth-session`, adaptador de sesión junto a Supabase Auth, refresco con rotación, revocación y logout (SSO en web; `prompt=login` en el móvil) | ✅ | `8433e9f` |
| `auth0_migration.sql`: `tasks.owner_id` a `text` y RLS por `auth.jwt()->>'sub'` | ✅ Escrito; lo ejecuta el usuario en Supabase | `8433e9f` |
| Tokens MD3 (`theme.ts`) y componentes accesibles (`ui.tsx`) aplicados a login, tareas y cabecera | ✅ | `95843e4` |
| CRUD de eventos (`events.ts`, `events_schema.sql`) con lista, detalle, formulario y pestañas | ✅ | `cc7024c` |
| Tests: servicio de eventos, pantallas, Auth0 y accesibilidad | ✅ | `2d1fd01` |
| Documentación: `SETUP_AUTH0_EVENTOS.md`, `EVENTS_API.md`, README, auditoría | ✅ | `d64431c` |
| Expo Web: `react-native-web`, `secureStore.ts` (SecureStore/`sessionStorage`), `webAlert.ts`, foto y permisos sin APIs nativas, columna de 720 px | ✅ | `a65a265`, `621845a`, `c57db0d` |
| Capturas en `docs/screenshots/` (15 de móvil, 11 de web y la de `yarn jest`) en "Demostración" del README, en orden de uso; coordenadas reales tapadas y ruta local difuminada en las fotos de la cámara | ✅ | `829064b` |
| Video de demostración en YouTube (https://youtu.be/A6aujhA5bhQ) enlazado en "Demostración" del README: móvil (Expo Go) y navegador, login con Auth0, tareas con cámara y GPS, sincronización y CRUD de eventos. Antes de subirlo se taparon con recuadros sólidos las coordenadas reales y la ruta local de la terminal, y se difuminó el escaneo del QR, donde la cámara leía el monitor; se verificó con OCR a 4 fotogramas por segundo | ✅ | `d49f3b9` |
| Dirección visual "Libreta de campo" sobre MD3: paleta verde de carta, Atkinson Hyperlegible, tarjetas con riel de sincronización, sello y bloque de día | ✅ | `346b8bd`, `e580625` |
| Login Auth0 en Expo Go contra el tenant real y pestaña Eventos cargada con el token de Auth0 (Third-Party Auth + Action `role`) | ✅ Probado en un teléfono | `0d528d0` |
| Code review completo (4 hallazgos importantes, todos corregidos con test): refresco concurrente con rotación cerraba la sesión; ids de tareas importadas chocaban entre usuarios de Auth0; en web la clave AES duraba menos que las tareas; en web el logout de Auth0 quedaba bloqueado | ✅ | `10ef8a7`, `98cf35a`, `f9ea5db`, `eea065f` |
| Pantalla de tareas como la de eventos: primero la lista con "+ Agregar nueva tarea"; el formulario (alta o edición) se abre en su propia vista con "Cancelar" y, al guardar, vuelve a la lista con el aviso "Tarea agregada." o "Tarea actualizada." | ✅ | `37b0afb` |
| Chips de estado de eventos distinguibles: Programado en ámbar (terciario), Realizado en verde, Cancelado en rojo, cada uno con ícono (○ ✓ ✕) para no depender solo del color | ✅ | `6094b88` |
| Fecha y hora del evento con selector nativo (`DateTimeField`): diálogos Material de 24 h en Android, ruleta en iOS, `datetime-local` en web; el error "Elige la fecha y la hora del evento." se anuncia igual que en los demás campos | ✅ | `8ce9f12` |
| Login reordenado: formulario de correo arriba con "Entrar" como único botón filled; "Continuar con Auth0" debajo como outlined (un solo botón de máximo énfasis, MD3) | ✅ | `51e0ce9` |
| Cierre de sesión de Auth0 en Android: el navegador quedaba en "Found. Redirecting to exp://…?code=…" sin volver a la app. Abrir la pestaña en la tarea de la app (`createTask: false`) rompió el login, así que se revirtió: en el móvil el logout ya no abre `/v2/logout` y cada login envía `prompt=login` | ✅ Probado en el teléfono (Firefox como navegador predeterminado) | `fdca7c9` |
| Pruebas E2E con Appium ejecutadas por primera vez: APK de release (`expo prebuild` + `gradlew assembleRelease`, JDK 17) en un emulador Pixel 7 con Android 15; GPS simulado, foto con la cámara del sistema y sincronización → **3/3 aprobadas** | ✅ | `f7c3c82`, `fdbaef6` |
| Login con Auth0 en Expo Web: aplicación *Single Page Application* propia (`EXPO_PUBLIC_AUTH0_WEB_CLIENT_ID`), porque la Native no ofrece *Allowed Web Origins*/CORS; login y cierre de sesión probados en el navegador | ✅ | `f1c9b05` |
| P18 en vivo (validación + cuota de 200): encontró que `latitude` sin `longitude` pasaba el CHECK; corregido | ✅ | `c4f2f4c` |
| P17 en vivo: aislamiento de eventos probado por API con dos cuentas de Supabase y desde la app con dos cuentas de Auth0 (cada una ve solo sus eventos; tres dueños distintos en la tabla) | ✅ | `9fd363f` |

**Decisiones:**
- `expo-auth-session` en lugar de `react-native-auth0`, porque la app corre en Expo Go y no tiene módulos nativos propios.
- Auth0 **coexiste** con Supabase Auth detrás de `src/auth.ts`: App, la sincronización y los 47 tests existentes no cambian. Las sesiones guardadas antes no tienen `provider` y se tratan como de Supabase.
- RLS por `auth.jwt()->>'sub'` en lugar de `auth.uid()`: el `sub` de Auth0 (`auth0|…`) no es un uuid. `safeKey()` adapta ese id para las claves de SecureStore y las carpetas de fotos; los uuid quedan iguales, así que no hace falta migrar claves.
- MD3 con tokens propios, sin `react-native-paper`: evita dependencias nativas extra y un rediseño completo.
- Fecha del evento: al principio se escribía como texto validado (`AAAA-MM-DD HH:mm`) para no sumar una dependencia nativa. Se reemplazó por `@react-native-community/datetimepicker` porque escribir la fecha a mano era incómodo y propenso a errores, y el paquete viene incluido en Expo Go. Se usa el selector nativo de cada plataforma (calendario y reloj Material en Android, ruleta en iOS); en web, `DateTimeField.web.tsx` usa `datetime-local`, porque el paquete no soporta web.
- Pestañas Tareas/Eventos con estado en `App.tsx`; se mantiene la decisión de no usar librería de navegación.
- Diseño: identidad dentro de MD3 en vez de un tema genérico. Se cambian los valores de los roles (no los roles), la tipografía pasa a Atkinson Hyperlegible por su foco en baja visión y los metadatos reales de la app (coordenadas, precisión, hora, sincronización) forman el "sello" de cada tarjeta. Las fuentes cargan sin bloquear el arranque.
- Redirect de Auth0 en Expo Go: en SDK 58, `Constants.executionEnvironment` no siempre es `storeClient` dentro de Expo Go, y `makeRedirectUri` devolvía `mytodos://auth` (esquema que Expo Go no abre: el navegador quedaba en "Redirecting to mytodos://auth"). `getRedirectUri()` detecta Expo Go por `expoGoConfig` y arma `exp://<IP>:8081/--/auth`.
- Expo Web con alternativas en vez de ramas por plataforma en cada pantalla: `secureStore.ts` usa `sessionStorage` para la sesión y `localStorage` para la clave AES, que debe durar lo mismo que las tareas (el navegador no tiene keystore; se acepta como riesgo 10) y `webAlert.ts` reemplaza `Alert.alert`, que en `react-native-web` no hace nada y se saltaba las confirmaciones de borrado. El AES-GCM de `expo-crypto` funciona en web sin cambios.

**Verificación:** `yarn tsc --noEmit` ✅ · `yarn expo export --platform android` ✅ · `yarn expo export --platform web` ✅ (login renderizado en Chromium headless a 1440 y 375 px) · `yarn jest` 145/145 ✅ (13 suites).

## Fase 4 — Documentación del framework y patrones de diseño

Solo documentación y comentarios: no cambian el comportamiento, las dependencias ni la configuración de la app.

| Entregable | Estado | Commit |
|---|---|---|
| README: comparación de frameworks, tres patrones de diseño con sus archivos y explicación de componentes, estado, hooks y Expo | ✅ | `ec19eaa` |
| README: diagrama de arquitectura con la capa de servicios de `src/` y enlaces a las secciones nuevas en "Contenido" | ✅ | — |

**Decisiones:**
- Los patrones y hooks citados son los que existen en el código. La app no usa Context ni hooks propios, y el README lo dice en vez de agregarlos solo para mencionarlos.

**Verificación:** no se volvieron a ejecutar las pruebas porque en el código solo cambiaron comentarios; siguen vigentes los resultados de la Fase 3.
