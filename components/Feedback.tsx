'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { IconAlert, IconCheck, IconInfo, IconTrash, IconX, type IconComponent } from '@/components/Icons';
import { cn } from '@/lib/cn';

// Global, good-looking toasts + confirm/prompt dialogs — replaces the browser's alert()/confirm()/prompt().
// Use the hooks:  const { toast, confirm, prompt } = useFeedback();
//   toast.success('Saved')        toast.error('Something went wrong')
//   if (await confirm({ title, message, danger })) { ... }
//   const name = await prompt({ title, defaultValue });   // string, or null if cancelled

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
  duration: number;
}

export interface ToastApi {
  success: (m: string, ms?: number) => void;
  error: (m: string, ms?: number) => void;
  info: (m: string, ms?: number) => void;
}

export type DialogKind = 'confirm' | 'prompt';

export interface DialogOpts {
  title: string;
  message?: string;
  danger?: boolean;
  defaultValue?: string;
  placeholder?: string;
  maxLength?: number;
  cancelLabel?: string;
  confirmLabel?: string;
}

type DialogState = DialogOpts & { kind: DialogKind };
type DialogResult = boolean | string | null;

export interface FeedbackCtx {
  toast: ToastApi;
  confirm: (opts: DialogOpts) => Promise<boolean>;
  prompt: (opts: DialogOpts) => Promise<string | null>;
}

const FeedbackContext = createContext<FeedbackCtx | null>(null);

export function useFeedback(): FeedbackCtx {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useFeedback must be used inside <FeedbackProvider>');
  return ctx;
}

const TOAST_STYLE: Record<ToastType, { icon: IconComponent; ring: string; tint: string; bar: string }> = {
  success: { icon: IconCheck, ring: 'border-l-good', tint: 'bg-good/10 text-good-text', bar: 'bg-good' },
  error: { icon: IconAlert, ring: 'border-l-bad', tint: 'bg-bad/10 text-bad-text', bar: 'bg-bad' },
  info: { icon: IconInfo, ring: 'border-l-brand', tint: 'bg-brand/10 text-brand', bar: 'bg-brand' },
};

function Toast({ t, onClose }: { t: ToastItem; onClose: () => void }) {
  const s = TOAST_STYLE[t.type] || TOAST_STYLE.info;
  const Icon = s.icon;
  return (
    <div
      role="status"
      className={cn(
        'pointer-events-auto relative flex w-[340px] max-w-[88vw] items-start gap-3 overflow-hidden rounded-xl border border-line border-l-4 bg-white px-3.5 py-3 shadow-lift',
        'animate-toast-in',
        s.ring
      )}
    >
      <span className={cn('mt-0.5 grid size-7 flex-none place-items-center rounded-lg', s.tint)}>
        <Icon size={16} />
      </span>
      <p className="min-w-0 flex-1 py-0.5 text-sm break-words text-ink">{t.message}</p>
      <button className="btn-icon -mr-1 flex-none text-ink-3 hover:text-ink" onClick={onClose} aria-label="Dismiss">
        <IconX size={15} />
      </button>
      {t.duration > 0 && <span className={cn('absolute bottom-0 left-0 h-[3px] animate-toast-bar', s.bar)} style={{ animationDuration: `${t.duration}ms` }} />}
    </div>
  );
}

function Dialog({ d, onResolve }: { d: DialogState; onResolve: (val: DialogResult) => void }) {
  const [value, setValue] = useState(d.defaultValue || '');
  const inputRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const isPrompt = d.kind === 'prompt';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onResolve(isPrompt ? null : false);
    };
    window.addEventListener('keydown', onKey);
    const id = setTimeout(() => (isPrompt ? inputRef.current : confirmRef.current)?.focus(), 50);
    return () => {
      window.removeEventListener('keydown', onKey);
      clearTimeout(id);
    };
  }, [isPrompt, onResolve]);

  function submit() {
    if (isPrompt) {
      const v = value.trim();
      if (!v) return;
      onResolve(v);
    } else {
      onResolve(true);
    }
  }

  return (
    <div className="fixed inset-0 z-[1000] grid place-items-center p-4">
      <div className="absolute inset-0 animate-fade-in bg-slate-900/50 backdrop-blur-[2px]" onClick={() => onResolve(isPrompt ? null : false)} />
      <div className="relative w-full max-w-[420px] animate-dialog-in rounded-2xl bg-white p-6 shadow-2xl shadow-black/30">
        <div className="flex items-start gap-3.5">
          <span
            className={cn(
              'grid size-11 flex-none place-items-center rounded-xl',
              d.danger ? 'bg-bad/10 text-bad-text' : 'bg-brand/10 text-brand'
            )}
          >
            {d.danger ? <IconTrash size={20} /> : <IconInfo size={20} />}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold tracking-tight">{d.title}</h2>
            {d.message && <p className="mt-1 text-sm whitespace-pre-line text-ink-2">{d.message}</p>}
          </div>
        </div>

        {isPrompt && (
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            placeholder={d.placeholder}
            maxLength={d.maxLength || 100}
            className="mt-4 w-full"
          />
        )}

        <div className="mt-6 flex justify-end gap-2.5">
          <button className="btn" onClick={() => onResolve(isPrompt ? null : false)}>
            {d.cancelLabel || 'Cancel'}
          </button>
          <button
            ref={confirmRef}
            className={cn('btn', d.danger ? 'border-0 bg-bad text-white hover:bg-red-600' : 'btn-primary')}
            onClick={submit}
            disabled={isPrompt && !value.trim()}
          >
            {d.confirmLabel || (d.danger ? 'Delete' : 'Confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const idRef = useRef(0);
  const resolver = useRef<((val: DialogResult) => void) | null>(null);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const push = useCallback(
    (type: ToastType, message: string, duration = 4200) => {
      if (!message) return;
      const id = ++idRef.current;
      setToasts((list) => [...list, { id, type, message: String(message), duration }]);
      if (duration > 0) setTimeout(() => dismiss(id), duration + 150);
    },
    [dismiss]
  );

  const toast = useRef<ToastApi>({
    success: (m, ms) => push('success', m, ms),
    error: (m, ms) => push('error', m, ms ?? 6000),
    info: (m, ms) => push('info', m, ms),
  }).current;

  const openDialog = useCallback(<T extends DialogResult>(kind: DialogKind, opts: DialogOpts): Promise<T> => {
    return new Promise<T>((resolve) => {
      resolver.current = resolve as (val: DialogResult) => void;
      setDialog({ kind, ...opts });
    });
  }, []);

  const confirm = useCallback((opts: DialogOpts) => openDialog<boolean>('confirm', opts), [openDialog]);
  const prompt = useCallback((opts: DialogOpts) => openDialog<string | null>('prompt', opts), [openDialog]);

  const resolveDialog = useCallback((val: DialogResult) => {
    setDialog(null);
    resolver.current?.(val);
    resolver.current = null;
  }, []);

  const ctx: FeedbackCtx = { toast, confirm, prompt };

  return (
    <FeedbackContext.Provider value={ctx}>
      {children}
      <div className="pointer-events-none fixed top-4 right-4 z-[1010] flex flex-col items-end gap-2.5 print:hidden">
        {toasts.map((t) => (
          <Toast key={t.id} t={t} onClose={() => dismiss(t.id)} />
        ))}
      </div>
      {dialog && <Dialog d={dialog} onResolve={resolveDialog} />}
    </FeedbackContext.Provider>
  );
}
