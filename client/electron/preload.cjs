// electron/preload.js
// Runs in an isolated context bridging the renderer (your React app) and
// Node.js. Meety's frontend doesn't need any native OS APIs (it does
// everything over HTTP/WebSocket to your hosted backend), so this is
// intentionally minimal. Add contextBridge.exposeInMainWorld(...) calls here
// later if you want e.g. native notifications or file drag-and-drop from disk.
