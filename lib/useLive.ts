'use client';

import { useEffect, useRef, useState } from 'react';
import { getSocket } from './socket';

/**
 * Run `handler` whenever the server pushes any of the given live events.
 * Multiple events that arrive close together are coalesced into one call.
 * Also re-fires once after the socket reconnects, so a page that fell behind
 * while the connection was down catches up as soon as it comes back.
 *
 *   useLive(['activity', 'employees'], load);
 */
export function useLive(
  events: string | string[],
  handler: () => void,
  { debounceMs = 1200 }: { debounceMs?: number } = {}
): void {
  const ref = useRef(handler);
  ref.current = handler;
  const list = Array.isArray(events) ? events : [events];
  const key = list.join(',');

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    let timer: ReturnType<typeof setTimeout>;
    const fire = () => {
      clearTimeout(timer);
      timer = setTimeout(() => ref.current(), debounceMs);
    };
    // When the connection comes back, reload once: we may have missed events.
    const onReconnect = () => fire();
    for (const e of list) socket.on(e, fire);
    socket.io.on('reconnect', onReconnect);
    return () => {
      clearTimeout(timer);
      for (const e of list) socket.off(e, fire);
      socket.io.off('reconnect', onReconnect);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, debounceMs]);
}

/**
 * Track whether the live connection is currently up, for a status dot.
 *   const live = useLiveStatus();
 */
export function useLiveStatus(): boolean {
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    setConnected(socket.connected);
    const up = () => setConnected(true);
    const down = () => setConnected(false);
    socket.on('connect', up);
    socket.on('disconnect', down);
    return () => {
      socket.off('connect', up);
      socket.off('disconnect', down);
    };
  }, []);

  return connected;
}
