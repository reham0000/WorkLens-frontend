'use client';

import { useEffect, useRef } from 'react';
import { getSocket } from './socket';

/**
 * Run `handler` whenever the server pushes any of the given live events.
 * Multiple events that arrive close together are coalesced into one call.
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
    for (const e of list) socket.on(e, fire);
    return () => {
      clearTimeout(timer);
      for (const e of list) socket.off(e, fire);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, debounceMs]);
}
