import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { useEffect, useRef, useState, useCallback } from 'react';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface CollabUser {
  clientId: number;
  name: string;
  color: string;
  isTyping: boolean;
  isSelf: boolean;
}

export interface CollaborationState {
  doc: Y.Doc | null;
  provider: WebsocketProvider | null;
  connected: boolean;
  users: CollabUser[];
  typingUsers: CollabUser[];
  localUser: { name: string; color: string } | null;
  setTyping: (isTyping: boolean) => void;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const ADJECTIVES = ['Swift', 'Bright', 'Bold', 'Silent', 'Witty', 'Calm', 'Eager', 'Keen'];
const NOUNS = ['Falcon', 'Otter', 'Penguin', 'Fox', 'Wolf', 'Lynx', 'Bear', 'Owl'];

const randomUserName = (): string =>
  `${ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)]} ${
    NOUNS[Math.floor(Math.random() * NOUNS.length)]
  }`;

/** Generate a visually distinct, saturated color for a user cursor */
const randomColor = (): string => {
  const hues = [0, 30, 60, 150, 180, 200, 240, 270, 300, 330];
  const hue = hues[Math.floor(Math.random() * hues.length)];
  return `hsl(${hue}, 75%, 60%)`;
};

const STORAGE_KEY = (room: string) => `collab-ydoc-${room}`;
const USER_STORAGE_KEY = 'collab-local-user';

// ─── Hook ─────────────────────────────────────────────────────────────────────

export const useCollaboration = (roomName: string): CollaborationState => {
  const [connected, setConnected] = useState(false);
  const [users, setUsers] = useState<CollabUser[]>([]);
  const [typingUsers, setTypingUsers] = useState<CollabUser[]>([]);

  // Stable refs — avoid recreating doc/provider on re-renders
  const docRef = useRef<Y.Doc | null>(null);
  const providerRef = useRef<WebsocketProvider | null>(null);
  const localUserRef = useRef<{ name: string; color: string } | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Initialize Yjs document and WebSocket provider ──
  useEffect(() => {
    // 1. Restore or create local user identity
    let localUser: { name: string; color: string };
    const storedUser = sessionStorage.getItem(USER_STORAGE_KEY);
    if (storedUser) {
      localUser = JSON.parse(storedUser);
    } else {
      localUser = { name: randomUserName(), color: randomColor() };
      sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(localUser));
    }
    localUserRef.current = localUser;

    // 2. Create Yjs document
    const ydoc = new Y.Doc();
    docRef.current = ydoc;

    // 3. Restore persisted offline state from localStorage
    const storedUpdate = localStorage.getItem(STORAGE_KEY(roomName));
    if (storedUpdate) {
      try {
        const binary = Uint8Array.from(JSON.parse(storedUpdate));
        Y.applyUpdate(ydoc, binary);
      } catch (e) {
        console.warn('[Collab] Could not restore local doc state:', e);
      }
    }

    // 4. Persist every update to localStorage (offline support)
    const persistUpdate = () => {
      const encoded = Array.from(Y.encodeStateAsUpdate(ydoc));
      localStorage.setItem(STORAGE_KEY(roomName), JSON.stringify(encoded));
    };
    ydoc.on('update', persistUpdate);

    // 5. Connect WebSocket provider
    const wsUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:1234';
    const provider = new WebsocketProvider(wsUrl, roomName, ydoc, {
      connect: true,
    });
    providerRef.current = provider;

    // 6. Set local awareness (identity + presence)
    provider.awareness.setLocalStateField('user', {
      name: localUser.name,
      color: localUser.color,
      isTyping: false,
    });

    // 7. Sync awareness → React state
    const syncUsers = () => {
      const states = provider.awareness.getStates();
      const localClientId = provider.awareness.clientID;

      const allUsers: CollabUser[] = [];
      states.forEach((state, clientId) => {
        if (!state?.user) return;
        allUsers.push({
          clientId,
          name: state.user.name,
          color: state.user.color,
          isTyping: state.user.isTyping ?? false,
          isSelf: clientId === localClientId,
        });
      });

      // Sort: self first, then alphabetically
      allUsers.sort((a, b) => {
        if (a.isSelf) return -1;
        if (b.isSelf) return 1;
        return a.name.localeCompare(b.name);
      });

      setUsers(allUsers);
      setTypingUsers(allUsers.filter((u) => u.isTyping && !u.isSelf));
    };

    provider.awareness.on('change', syncUsers);
    syncUsers(); // initial sync

    // 8. Track WebSocket connection status
    const onStatus = ({ status }: { status: string }) => {
      setConnected(status === 'connected');
    };
    provider.on('status', onStatus);

    // 9. Cleanup on unmount
    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      ydoc.off('update', persistUpdate);
      provider.awareness.off('change', syncUsers);
      provider.off('status', onStatus);
      provider.destroy();
      ydoc.destroy();
      docRef.current = null;
      providerRef.current = null;
    };
  }, [roomName]);

  // ── Typing indicator ──────────────────────────────────────────────────────
  const setTyping = useCallback((isTyping: boolean) => {
    const provider = providerRef.current;
    if (!provider) return;

    provider.awareness.setLocalStateField('user', {
      ...provider.awareness.getLocalState()?.user,
      isTyping,
    });

    // Debounce: auto-reset isTyping after 1.5s of inactivity
    if (isTyping) {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => {
        provider.awareness.setLocalStateField('user', {
          ...provider.awareness.getLocalState()?.user,
          isTyping: false,
        });
      }, 1500);
    }
  }, []);

  return {
    doc: docRef.current,
    provider: providerRef.current,
    connected,
    users,
    typingUsers,
    localUser: localUserRef.current,
    setTyping,
  };
};
