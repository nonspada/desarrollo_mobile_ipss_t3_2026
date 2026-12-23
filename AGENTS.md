# AGENTS.md

Instructions for any coding agent working on this repo. Written in English on purpose
(see `README.md` → "Desarrollo asistido por IA"); user-facing UI text, `README.md`,
`docs/` and `SECURITY_AUDIT.md` stay in **Spanish**.

## Product and sources of truth
Mobile To-Do app (MyToDos), multi-user, with camera/GPS peripherals, Supabase backend
(auth + REST sync) and encrypted local storage. Read in order before changing behavior:
1. `docs/1_BRIEF.md` — goal and scope.
2. `docs/2_DOMAIN.md` — entities (`User`, `Task`, `TaskLocation`), isolation and business rules.
3. `docs/3_STACK.md` — inherited stack and allowed packages.
4. `docs/4_DESIGN.md` — screens, permission flow, task components.
5. `docs/5_MVP.md` — acceptance criteria.
6. `docs/6_CIERRE.md` — technical log, decisions, milestone status (one section per phase at the end).
7. `SECURITY_AUDIT.md` — security findings and accepted residual risks.

## Stack and package manager
- **Expo SDK 58 (Expo Go, managed) + React Native 0.88 + TypeScript strict + Yarn 4 (Berry).**
- **Yarn only**, never `npm`/`pnpm`. `nodeLinker: node-modules` (PnP breaks Metro/Expo).
- Add packages with `yarn expo install <pkg>` (SDK-compatible version; `npx` falls back to npm
  and changes nothing), then check `yarn.lock`.
  **Ask before installing anything.** The app has no third-party networking/crypto deps on purpose:
  `fetch` for HTTP, `expo-crypto` for AES-GCM.
- If `yarn install` fails with "... are quarantined": `npmMinimalAgeGate` is already `0` in
  `.yarnrc.yml`; don't raise it without a reason.
- `e2e/` is a **separate Yarn project** (Appium + WebdriverIO); never add its deps to the root.

## Structure (flat, no nested folders)
- `App.tsx` — session gate, task list, sync/import. No navigation library (2 screens; decided).
- `src/` — `types`, `config` (env), `api` (HTTPS-only fetch), `auth` (session adapter: Supabase or
  Auth0), `auth0` (PKCE login/refresh/revoke), `crypto` (AES-GCM per-user key), `secureStore`
  (SecureStore; web: sessionStorage, or localStorage with `persistent`), `webAlert` (Alert → window.confirm on web), `storage`
  (encrypted AsyncStorage), `sync` (push/import), `events` (remote Events CRUD), `DateTimeField` (native date/time picker; `.web.tsx` uses `datetime-local`), `sanitize`, `permissions`,
  `photos`, `location`, `theme` (MD3 tokens), `ui` (shared accessible MD3 components) and the screens.
- `__tests__/` Jest suites · `test-utils/` deterministic native mocks · `e2e/` Appium specs ·
  `supabase/schema.sql` table + RLS.

## Settled decisions (don't reopen without a new reason)
- Supabase over plain `fetch` (no `supabase-js`). Session tokens only in `expo-secure-store`.
- Tasks encrypted at rest (AES-256-GCM, per-user key in SecureStore). Photos are not uploaded.
- GPS accuracy threshold 50 m, fixed in `src/location.ts`; timeout 8 s.
- One photo per task, camera or gallery, no cropping.
- No ESLint configured; don't add it unless asked.
- Auth0 via `expo-auth-session` (Expo Go), coexisting with Supabase Auth behind `src/auth.ts`.
  Supabase trusts Auth0 JWTs through Third-Party Auth; RLS uses `auth.jwt()->>'sub'`, never `auth.uid()`.
- MD3 via own tokens in `src/theme.ts` + `src/ui.tsx` (no `react-native-paper`). Visual direction
  "Libreta de campo": map-green seed, Atkinson Hyperlegible (one face per weight via `fonts`), outlined
  cards with a mono `stamp` line; change role values, not roles. Interactive elements
  must be ≥48dp with Spanish `accessibilityLabel`/role/state; announce errors with live regions.
- Event date/time uses `@react-native-community/datetimepicker` with each platform's native style (Material dialogs on Android, spinner on iOS); no hand-typed dates.
- Expo Web is supported (`yarn web`): native-only APIs go through fallbacks (`secureStore`, `webAlert`,
  `Platform.OS === 'web'` in `photos`/`permissions`); never import SecureStore or expo-file-system directly elsewhere.

## Peripherals, permissions and security
- Request camera/gallery/location **just in time**, never on app start. Declare them in `app.json`.
- Handle `denied` and `blocked` (`canAskAgain=false`) with a clear message and an
  "Abrir ajustes" action (`src/permissions.ts`); never crash, never block task creation.
- Compress images and persist them under `documentDirectory/photos/<userId>/` (not cache).
- Reject null or `(0, 0)` coordinates; save the task with a degraded location status instead.
- Strict per-user isolation locally (namespaced + encrypted) and remotely (RLS).
- HTTPS only; sanitize every free-text input; never commit `.env` or a `service_role` key.

## Tests (mandatory)
- Jest covers camera (granted/denied/blocked/canceled/URI attached), GPS (granted, valid coords,
  timeout/error, denied), auth/session, encryption, sync/import and per-user isolation.
- Mock native modules deterministically (`test-utils/nativeMocks.ts`) so tests run in CI without hardware.

## Definition of done (run before closing any milestone)
```bash
yarn tsc --noEmit
yarn jest
yarn expo export --platform android --output-dir /tmp/check && rm -rf /tmp/check
yarn expo export --platform web --output-dir /tmp/web && rm -rf /tmp/web
```
Then update `docs/6_CIERRE.md`.

## Git
- Real history, no squashing. Work on the current evaluation branch (`EXAMEN`); never commit to `main`.
- Commits in **English**, conventional style (`feat(sync): ...`), imperative, with a body that explains
  the *why* of non-obvious decisions (tooling workarounds, package changes, trade-offs).
