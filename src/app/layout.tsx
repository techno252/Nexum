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
        <Toaster theme="dark" position="bottom-center" offset={24} mobileOffset={{ bottom: 88 }}
          toastOptions={{ style: { background: "#1d1d20e6", border: "1px solid #ffffff1f", color: "#f4f2ee", borderRadius: 16, backdropFilter: "blur(20px) saturate(1.3)", boxShadow: "inset 0 1px 0 #ffffff12, 0 20px 50px -12px #000d" } }} />
      </body>
    </html>
  );
}
