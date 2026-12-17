import './globals.css';
import { ToastProvider } from '@/components/ToastContext';
import { ThemeProvider } from '@/components/ThemeContext';

export const metadata = {
  title: 'GLORY BIBLE — Bible Shop & Customer GST Billing System',
  description:
    'Production-grade Bible Shop Management, Customer GST Billing, Birthday Alerts, Expense Analytics & Auditor Hub.',
  icons: {
    icon: '/images/glory-bible-logo.jpg',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
