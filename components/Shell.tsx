'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { getToken, logout } from '@/lib/api';
import { connectSocket, disconnectSocket } from '@/lib/socket';
import { cn } from '@/lib/cn';
import { IconBell, IconBrain, IconLogout, IconMenu, IconMonitor, IconOverview, IconReport, IconSettings, IconTag, IconUserPlus, IconUsers, type IconComponent } from './Icons';
import AlertBell from './AlertBell';

interface NavLink {
  href: string;
  label: string;
  icon: IconComponent;
  match?: string[];
}

interface NavGroup {
  section: string;
  items: NavLink[];
}

const NAV: NavGroup[] = [
  {
    section: 'Monitoring',
    items: [
      { href: '/', label: 'Overview', icon: IconOverview },
      { href: '/employees', label: 'Employees', icon: IconUsers, match: ['/employees', '/employee/'] },
      { href: '/reports', label: 'Reports', icon: IconReport },
      { href: '/alerts', label: 'Alerts', icon: IconBell },
      { href: '/invites', label: 'Add employee', icon: IconUserPlus },
    ],
  },
  {
    section: 'AI',
    items: [
      { href: '/labels', label: 'Training data', icon: IconTag },
      { href: '/model', label: 'AI model', icon: IconBrain },
    ],
  },
  {
    section: 'System',
    items: [{ href: '/settings', label: 'Settings', icon: IconSettings }],
  },
];

function isActive(path: string, item: NavLink): boolean {
  if (item.href === '/') return path === '/';
  return (item.match || [item.href]).some((m) => path.startsWith(m));
}

const navItem =
  'flex w-full cursor-pointer items-center gap-[11px] rounded-[10px] px-3 py-2.5 mb-0.5 text-left text-sm font-medium transition duration-200 ease-snappy hover:no-underline';

export default function Shell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [ready, setReady] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!getToken()) router.replace('/login');
    else {
      setReady(true);
      connectSocket(); // start live updates
    }
  }, [router]);

  const handleLogout = () => {
    disconnectSocket();
    logout();
  };

  useEffect(() => setMenuOpen(false), [path]);

  if (!ready) return null;
  return (
    <div className="flex min-h-screen">
      <aside
        className={cn(
          'no-print fixed top-0 left-0 z-[60] flex h-screen w-[248px] flex-none flex-col bg-gradient-to-b from-indigo-950 via-blue-950 to-slate-900 px-3.5 py-5 text-indigo-200 transition-transform duration-300 ease-snappy',
          'lg:sticky lg:translate-x-0',
          menuOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-center gap-[11px] px-2 pt-1 pb-[26px] text-white">
          <span className="grid size-[38px] place-items-center rounded-[11px] bg-brand-grad text-white shadow-lg shadow-indigo-500/40">
            <IconMonitor size={18} />
          </span>
          <span>
            <b className="block text-base">Office Monitor</b>
            <small className="block text-[11px] text-indigo-300/80">Productivity insights</small>
          </span>
        </div>

        <nav className="flex-1 overflow-x-hidden overflow-y-auto">
          {NAV.map((group) => (
            <div key={group.section} className="mb-5">
              <div className="px-3 pb-2 text-[11px] font-semibold tracking-widest text-indigo-300/60 uppercase">{group.section}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(path, item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      navItem,
                      active
                        ? 'bg-brand-grad text-white shadow-lg shadow-indigo-600/40'
                        : 'text-indigo-200 hover:translate-x-[3px] hover:bg-white/10 hover:text-white'
                    )}
                  >
                    <Icon />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <button className={cn(navItem, 'mt-2 border-0 bg-transparent text-indigo-200 hover:bg-red-500/20 hover:text-white')} onClick={handleLogout}>
          <IconLogout />
          <span>Log out</span>
        </button>
      </aside>

      {menuOpen && <div className="fixed inset-0 z-[55] animate-fade-in bg-slate-900/45 lg:hidden" onClick={() => setMenuOpen(false)} />}

      <div className="min-w-0 flex-1">
        <div className="no-print sticky top-0 z-30 flex items-center gap-2.5 border-b border-line bg-white/85 px-4 py-2.5 backdrop-blur">
          <button className="btn btn-icon lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <IconMenu />
          </button>
          <b className="lg:hidden">Office Monitor</b>
          <div className="ml-auto flex items-center gap-2">
            <AlertBell />
          </div>
        </div>
        <main className="mx-auto max-w-[1320px] px-4 pt-5 pb-12 sm:px-8 sm:pt-7 print:max-w-none print:p-0">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, children }: { title: ReactNode; subtitle?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-5 flex animate-fade-up flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="m-0 text-[26px] font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-ink-2">{subtitle}</p>}
      </div>
      {children && <div className="no-print flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}
