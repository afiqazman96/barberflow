import type { Metadata, Viewport } from "next";
import { Sora } from "next/font/google";
import { Toaster } from "sonner";
import { ServiceWorkerRegister } from "@/components/pwa/sw-register";
import "./globals.css";

// One typeface for both roles (body + display) — the rose/bold-outline
// system's Sora, replacing the old Manrope/Outfit pairing. Both CSS vars
// point at it so every existing `var(--font-manrope)`/`var(--font-outfit)`
// consumer gets it without a rename sweep.
const sora = Sora({
  variable: "--font-manrope",
  subsets: ["latin"],
});

const soraDisplay = Sora({
  variable: "--font-outfit",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "BarberFlow",
    template: "%s · BarberFlow",
  },
  description:
    "Premium SaaS barber & salon management — queue, booking, POS, commissions.",
  applicationName: "BarberFlow",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "BarberFlow",
  },
  formatDetection: { telephone: false },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#fbf0d9",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${sora.variable} ${soraDisplay.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
(function () {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.getRegistrations().then(function (regs) {
    regs.forEach(function (r) { r.unregister(); });
  });
  if ('caches' in window) {
    caches.keys().then(function (keys) {
      keys.forEach(function (k) { caches.delete(k); });
    });
  }
})();`,
          }}
        />
      </head>
      <body className="min-h-full">
        <ServiceWorkerRegister />
        {children}
        <Toaster
          theme="light"
          position="top-center"
          offset={{ top: "calc(env(safe-area-inset-top) + 1.5rem)" }}
          mobileOffset={{ top: "calc(env(safe-area-inset-top) + 1rem)" }}
          toastOptions={{
            style: {
              background: "var(--bg-elevated)",
              border: "1px solid var(--border)",
              color: "var(--text)",
            },
          }}
        />
      </body>
    </html>
  );
}
