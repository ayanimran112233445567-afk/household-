import type { Metadata, Viewport } from 'next';
import { ThemeProvider } from '@/components/ThemeProvider';
import FirebaseInit from '@/components/FirebaseInit';
import './globals.css';

export const metadata: Metadata = {
  title: 'HomeLedger — Family Home Expense Tracker (PKR)',
  description:
    'A luxury, shared family budget & expense tracker in Pakistani Rupees (PKR) powered by Firebase Cloud Firestore.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#0f766e',
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('homeledger_theme');
    if (saved === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="font-sans antialiased bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-teal-100 dark:selection:bg-teal-900 selection:text-teal-900 dark:selection:text-teal-100 transition-colors duration-200">
        <ThemeProvider>
          <FirebaseInit />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
