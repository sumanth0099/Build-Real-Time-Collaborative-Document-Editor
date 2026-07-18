# CollabDoc — Real-Time Collaborative Document Editor

A production-grade, real-time collaborative text editor built with **CRDTs (Yjs)**, **WebSockets**, **React + TipTap**, and a premium glassmorphic UI.

---

## ✨ Features

| Feature | Details |
|---|---|
| **Real-Time Sync** | Conflict-free concurrent editing via Yjs CRDT — `< 300ms` latency |
| **Remote Cursors** | Colored, named cursors for each collaborator visible in real-time |
| **Active User List** | Live sidebar showing all connected users with avatars |
| **Typing Indicators** | Animated "X is typing…" with 1.5s debounce |
| **Rich Text Toolbar** | Bold, Italic, Underline, H1, H2, Lists, Undo/Redo |
| **Keyboard Shortcuts** | Ctrl/Cmd+B, I, U, Z — all standard shortcuts work |
| **Collaborative Undo** | Y.UndoManager — undo only YOUR own changes |
| **Offline Support** | localStorage persistence via `Y.encodeStateAsUpdate` |
| **Accessibility** | WCAG-compliant: `role="toolbar"`, `aria-pressed`, keyboard nav |
| **Docker** | Docker Compose orchestrates frontend + WebSocket server |

---

## 🏗️ Architecture

```
Browser (Client A)                   Browser (Client B)
┌─────────────────────┐              ┌─────────────────────┐
│  TipTap Editor      │              │  TipTap Editor      │
│  ↕ y-prosemirror    │              │  ↕ y-prosemirror    │
│  Y.Doc (Yjs CRDT)   │              │  Y.Doc (Yjs CRDT)   │
│  WebsocketProvider  │              │  WebsocketProvider  │
└────────┬────────────┘              └──────────┬──────────┘
         │ Binary delta (Uint8Array)             │
         ▼                                       ▼
┌─────────────────────────────────────────────────────────┐
│           Node.js WebSocket Server (y-websocket)        │
│   setupWSConnection → dumb relay (no conflict logic)    │
│   The CRDT math happens on the CLIENT — server relays   │
└─────────────────────────────────────────────────────────┘
```

### Why Yjs (CRDT) over Operational Transformation (OT)?

- **OT** (used by Google Docs) requires a **smart server** to transform conflicting operations. Complex to implement correctly.
- **Yjs CRDT** encodes conflict resolution **into the data structure itself**. The server is a "dumb relay" — it just forwards binary deltas. Clients always converge to the same state, regardless of the order updates arrive.
- Yjs uses **sequence CRDTs** (similar to RGA) internally — each character has a unique logical timestamp, so concurrent inserts are deterministically ordered.

### Data Flow

1. **User types** → TipTap dispatches a transaction
2. **y-prosemirror binding** converts it to a Yjs XmlFragment update
3. **Local doc updates immediately** (optimistic UI — no round-trip latency)
4. **Yjs generates a binary delta** (`Uint8Array`) representing only the new changes
5. **WebsocketProvider sends the delta** to the server
6. **Server broadcasts** the delta to all other clients in the same room
7. **Remote clients receive the delta**, Yjs merges it mathematically
8. **Editor re-renders** only the changed portions (no full document replacement)

### Offline Support

- On every update: `Y.encodeStateAsUpdate(ydoc)` is serialized and stored in `localStorage`
- On page load: the stored binary state is restored via `Y.applyUpdate(ydoc, storedData)` *before* connecting to the WebSocket
- When the WebSocket reconnects: Yjs calculates the delta between the offline state and server state and merges seamlessly

---

## 🚀 Quick Start

### Development (Two Terminals)

```bash
# Terminal 1: Start WebSocket server
node server/index.js

# Terminal 2: Start Vite dev server
npm run dev
```

Open `http://localhost:3000` in two browser windows (regular + incognito) to test collaboration.

### Using npm scripts

```bash
npm run dev          # Start Vite frontend on port 3000
npm run server:dev   # Start WebSocket server on port 1234
npm run test         # Run CRDT unit tests
npm run build        # Production build
```

### Docker Compose

```bash
# Build and run everything
docker compose up --build

# Frontend: http://localhost:3000
# WebSocket: ws://localhost:1234
```

---

## 🧪 Testing

```bash
npm run test
```

The test suite (`tests/crdt.spec.ts`) includes:

1. **Concurrent insert convergence** — two docs independently modified, then synced → same final text
2. **Sequential update propagation** — A types, B receives, B types → both converge
3. **Three-way concurrent merge** — three separate docs all converge
4. **Delete synchronization** — deletes propagate without corrupting remaining text
5. **Collaborative Undo** — UndoManager only reverts local changes
6. **Offline merge** — offline edits merge correctly on reconnection
7. **Binary serialization round-trip** — localStorage persistence works correctly

---

## 📁 Project Structure

```
├── src/
│   ├── components/
│   │   ├── Editor/DocumentEditor.tsx   # TipTap + Yjs binding + UndoManager
│   │   ├── Toolbar/Toolbar.tsx         # a11y toolbar (role=toolbar, aria-pressed)
│   │   ├── UserList/UserList.tsx       # Presence & typing indicators
│   │   └── Layout/Layout.tsx           # App shell, header, ARIA landmarks
│   ├── hooks/
│   │   └── useCollaboration.ts         # Y.Doc, WebsocketProvider, awareness
│   └── styles/
│       ├── main.css                    # Global design system (HSL tokens)
│       └── editor.css                  # TipTap, cursors, toolbar, layout
├── server/
│   ├── index.js                        # Node.js + ws + setupWSConnection
│   └── Dockerfile.server
├── tests/
│   └── crdt.spec.ts                    # Vitest CRDT convergence tests
├── Dockerfile.frontend
├── docker-compose.yml
├── .env.example
└── submission.yml
```

---

## ♿ Accessibility

- **Skip-to-main link** at top of page for keyboard users
- **`role="toolbar"`** on formatting toolbar container
- **`aria-pressed`** on toggle buttons (Bold, Italic, etc.) — reflects active state
- **`aria-label`** on all icon-only buttons
- **`aria-live="polite"`** on typing indicators section
- **Keyboard navigation** — Tab moves through toolbar, Arrow keys cycle between buttons
- **`Enter`/`Space`** activate buttons while focused
- **Standard shortcuts** — Ctrl+B, Ctrl+I, Ctrl+U work natively via TipTap keymaps

---

## 🌐 Environment Variables

| Variable | Default | Description |
|---|---|---|
| `VITE_WS_URL` | `ws://localhost:1234` | WebSocket server URL for the frontend |
| `PORT` | `1234` | Port for the WebSocket server |
| `HOST` | `0.0.0.0` | Bind host for the WebSocket server |
