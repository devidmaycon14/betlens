import './globals.css';
import { Suspense } from 'react';
import { RouteMemory } from '@/components/RouteMemory';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'BetLens',
  description: 'BetLens Scanner',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body>
        <Suspense fallback={null}>
          <RouteMemory />
        </Suspense>
        {children}
      </body>
    </html>
  );
}