import './globals.css';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import FeedbackProvider from '@/components/Feedback';

export const metadata: Metadata = {
  title: 'Prohori',
  description: 'Employee PC activity & productivity dashboard',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <FeedbackProvider>{children}</FeedbackProvider>
      </body>
    </html>
  );
}
