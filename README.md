# Meety

منصة دراسة جماعية بفيديو حقيقي متعدد المستخدمين، ملفات PDF متزامنة، وتظليل نصوص مباشر.

Meety is a collaborative study platform: real multi-user video calling (Jitsi),
synced PDF viewing and highlighting, live chat, and YouTube watch parties —
built for a small group of friends, not thousands of users.

## Stack

- **Frontend:** React (Vite) — `/client`
- **Backend:** Node.js + Express — `/server`
- **Real-time:** Socket.io
- **Database:** SQLite via `better-sqlite3` — `/server/db/meety.db` (auto-created)
- **Video/screen-share:** Jitsi Meet IFrame API (meet.jit.si, no self-hosting needed)
- **File storage:** local filesystem — `/server/uploads`

## Running it locally

You need two terminals.

**Terminal 1 — backend:**
```bash
cd server
npm install
node index.js
# -> Meety server listening on http://localhost:4000
```

**Terminal 2 — frontend:**
```bash
cd client
npm install
npm run dev
# -> http://localhost:5173
```

Open `http://localhost:5173` in **two different browser tabs (or two devices)**
to test the multi-user features — create a room in one tab, copy the link into
the other, and you should see both of you appear in the presence bar with
different colors, connect on video, and be able to chat/highlight/watch
together live.

By default the client expects the backend on `http://localhost:4000`. To
change this, edit `client/.env`:
```
VITE_SERVER_URL=http://your-backend-host:4000
```

## What's implemented (Phase 1)

All of Phase 1 has real backend logic behind it — nothing here is mocked or
UI-only. The core real-time/data layer (rooms, presence with persistent
per-user color, live chat, live highlight sync, file upload + broadcast) was
verified with an actual two-socket-client test (`server/test-sockets.js`) and
passed. The browser-dependent pieces (Jitsi video, pdf.js rendering, YouTube
sync) are implemented per each service's documented API but need a live
browser session to fully confirm — **please do the two-tab test above before
relying on this for a real session**, and open an issue/note if anything
doesn't behave as expected.

| # | Feature | Status |
|---|---|---|
| 1 | Room creation & joining via shareable URL | ✅ built & tested |
| 2 | Multi-user video/audio (Jitsi) | ✅ built, needs your browser test |
| 3 | Screen sharing (Jitsi built-in) | ✅ built, needs your browser test |
| 4 | Persistent per-user color | ✅ built & tested |
| 5 | File upload + live sync | ✅ built & tested |
| 6 | PDF rendering (pdf.js), navigation, zoom | ✅ built, needs your browser test |
| 7 | Synced highlighting, persisted | ✅ built & tested (backend); UI needs your browser test |
| 8 | YouTube watch-party sync | ✅ built, needs your browser test |
| 9 | Real-time chat, persisted | ✅ built & tested |
| — | PWA install (iPhone/Android/desktop, no store needed) | ✅ built & tested — manifest + service worker confirmed registering in a real browser |

Run `node server/test-sockets.js <roomId>` against a running backend to
re-verify the real-time core anytime.

## Project structure

```
server/
  index.js          # entry point
  db/                # SQLite schema + color assignment
  routes/            # REST: rooms, upload
  sockets/           # all Socket.io event handlers (payload shapes documented inline)
  uploads/           # uploaded PDFs, per room
client/
  src/
    pages/           # Home, Room
    components/      # VideoCall, PdfViewer, ChatPanel, WatchParty, etc.
    lib/              # socket client, identity, useRoom hook
```

## Phase 2

Not yet built. See the original spec for the prioritized backlog (flashcards,
quiz generation, confusion pings, Pomodoro, drawing layer, sticky notes,
persistent groups, etc.) — pick up from there in the next session.

## Building desktop (exe/dmg) & mobile (apk) apps

The app can also run as a native desktop app (Windows/Mac/Linux, via
Electron) or Android app (via Capacitor) that connects to your hosted
backend over the internet. Builds happen automatically on GitHub Actions —
see [`.github/workflows/build-apps.yml`](.github/workflows/build-apps.yml).

**Before building, point the app at your deployed backend** (see
[DEPLOY.md](./DEPLOY.md) for hosting it first):
```bash
# client/.env
VITE_SERVER_URL=https://your-backend.up.railway.app
```

### Automatic builds (recommended)
Push a version tag and GitHub Actions builds everything and attaches it to
a Release automatically:
```bash
git tag v1.0.0
git push origin v1.0.0
```
This produces, within a few minutes:
- `Meety-Windows-1.0.0-Setup.exe`
- `Meety-Mac-1.0.0.dmg`
- `Meety-Linux-1.0.0.AppImage`
- `app-debug.apk` (Android)

Every push to `main` also triggers a build (as unpublished workflow
artifacts, downloadable from the Actions tab) so you can sanity-check builds
before tagging a release.

### Building locally
You need the target OS for exe/dmg (Windows for exe, macOS for dmg — Apple
does not allow building .dmg files from Linux). Linux AppImage and Android
APK can be built from any OS with the right tooling installed.

```bash
cd client
npm install

# Desktop (run on matching OS)
npm run electron:build:win    # -> release/.../*.exe   (on Windows)
npm run electron:build:mac    # -> release/.../*.dmg   (on macOS)
npx electron-builder --linux  # -> release/.../*.AppImage (any OS)

# Android (needs Android Studio / SDK + JDK 17+ installed)
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
# -> android/app/build/outputs/apk/debug/app-debug.apk
```

### iOS (.ipa) — and the free alternative that actually works today
Building a real `.ipa` requires a macOS machine and an Apple Developer account
($99/year) for code signing — Apple does not allow installing unsigned apps
on iPhones, even for personal use. See "Building desktop & mobile apps"
below for what's needed if you want to go that route later.

**For now, Meety works on iPhone as a free PWA (Progressive Web App)** —
no App Store, no developer account, installs straight from Safari:

1. Open your deployed Meety link in **Safari** on the iPhone (must be Safari,
   not Chrome — iOS only allows installing PWAs from Safari)
2. Tap the **Share** button (square with an arrow)
3. Scroll down and tap **"Add to Home Screen"** (أضف إلى الشاشة الرئيسية)
4. Tap **Add**

Meety now appears as a real app icon on the home screen, opens full-screen
with no Safari address bar, and behaves like a native app — video calls,
PDF highlighting, and everything else works exactly the same, because it's
the same app; PWA is just a different install/packaging method for the same
web app, requiring no developer account and no App Store review.

## License

MIT — see [LICENSE](./LICENSE). Fork it, modify it, keep your version closed
or open, no obligation either way — just keep the copyright notice.
# meety
