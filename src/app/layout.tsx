import type { Metadata, Viewport } from "next";
import { AppProvider } from "@/providers/app-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "NOOK — Learn with clarity",
    template: "%s · NOOK",
  },
  description:
    "A calm, adaptive learning space that turns real understanding into visible progress—without streaks, pressure, or point farming.",
  applicationName: "NOOK",
  icons: {
    icon: "/favicon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f4f5ef",
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
