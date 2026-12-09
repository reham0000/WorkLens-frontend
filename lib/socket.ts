'use client';

import { io, type Socket } from 'socket.io-client';
import { getToken } from './api';

// One shared Socket.IO connection for the whole dashboard.
// The browser connects straight to the backend (same host, port 4000 by default).
// That works in dev (localhost) and in the office (http://<server-ip>:3000 -> :4000) with no extra setup.
let socket: Socket | undefined;

function backendUrl(): string {
  if (process.env.NEXT_PUBLIC_SOCKET_URL) return process.env.NEXT_PUBLIC_SOCKET_URL;
  const port = process.env.NEXT_PUBLIC_BACKEND_PORT || '4000';
  return `${window.location.protocol}//${window.location.hostname}:${port}`;
}

export function getSocket(): Socket | null {
  if (typeof window === 'undefined') return null;
  if (!socket) {
    socket = io(backendUrl(), {
      transports: ['websocket', 'polling'],
      auth: { token: getToken() },
      reconnection: true,
      reconnectionDelay: 1500,
    });
  }
  return socket;
}

/** Re-send the current token (after login) and (re)connect. */
export function connectSocket(): void {
  const s = getSocket();
  if (!s) return;
  s.auth = { token: getToken() };
  if (!s.connected) s.connect();
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = undefined;
  }
}
