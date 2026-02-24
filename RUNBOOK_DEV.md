# Dev Runbook (Expo iOS Simulator)

Goal: keep the iOS simulator pointed at the currently running Metro port and avoid wrong-port confusion.

## Happy Path (fixed port)

1) Install deps (once):
```
npm install
```

2) Start Metro on a known port:
```
npx expo start --clear --port 8081
```

3) Build/run the iOS simulator against the same port:
```
npx expo run:ios --port 8081
```

Expected: the dev client loads the JS bundle and shows the app.

## If port 8081 is in use

Use 8082 for both commands:
```
npx expo start --clear --port 8082
npx expo run:ios --port 8082
```

## Kill old Metro (manual helper)

If Metro is stuck or ports are blocked, find and stop the old process:
```
lsof -nP -iTCP:8081 -sTCP:LISTEN
lsof -nP -iTCP:8082 -sTCP:LISTEN
```

Then stop it:
```
kill <PID>
```

If it does not exit:
```
kill -9 <PID>
```

## Common Fixes

### Wrong-port dev client

- Open the dev client launcher and select the dev server that matches the port you started.
- If it does not appear, enter the server URL shown by Expo CLI (usually `http://localhost:8081` or `http://localhost:8082`).

### Stale dev client build

- If native changes were made (plugins, bundle ID, scheme), rebuild the dev client:
  ```
  npx expo run:ios --port 8081
  ```
- If the app still loads an old bundle, delete the app from the simulator and reinstall.

### Network/IP changes

- For simulator reliability, use `--localhost`:
  ```
  npx expo start --clear --port 8081 --localhost
  npx expo run:ios --port 8081
  ```
- If using LAN, the dev client URL must match the current IP printed by Expo CLI.

## Deep Link + Dev Client Scheme Consistency

- App deep link scheme is `forked` (see `app.config.ts`).
- iOS bundle ID is `com.forkedapp.app` and is included as a URL scheme for OAuth redirects.
- OAuth redirect URIs use `forked://` (see `services/auth.ts`).

Dev client notes:

- Development builds register a separate dev-client scheme (default `exp+forked` from Expo).
- App-specific deep links still use `forked://...` and are distinct from the dev-client launcher URL.

## Quick Verification

After following the happy path:

1) Simulator opens the app.
2) Expo CLI shows Metro connected.
3) Reload in the dev menu works without a “could not connect to dev server” error.
