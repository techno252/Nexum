import "@fontsource-variable/archivo/wdth.css";
import "@fontsource-variable/bodoni-moda/wght.css";
import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Nexum", template: "%s · Nexum" },
  description: "All your streaming subscriptions in one place.",
};
export const viewport: Viewport = { themeColor: "#09090a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster theme="dark" position="bottom-center" toastOptions={{ style: { background: "#1d1d20", border: "1px solid #ffffff17", color: "#f4f2ee" } }} />
      </body>
    </html>
  );
}
