import type { Metadata } from "next";
import { Plus_Jakarta_Sans, IBM_Plex_Sans_Arabic, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { AuthProvider } from "@/contexts/AuthContext";
import SplashScreenWrapper from "@/components/SplashScreenWrapper";
import MessageNotification from '@/components/moxbnb/MessageNotification';

// Same fonts as the mobile app.
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
});

const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Moxbnb - Locations et Expériences en Tunisie",
  description: "Plateforme nationale de locations de logements, expériences et services en Tunisie. Trouvez votre prochain séjour unique.",
  keywords: ["Moxbnb", "Tunisie", "locations", "logements", "expériences", "services", "voyage", "vacances"],
  authors: [{ name: "Moxbnb Team" }],
  icons: {
    icon: "/logo.svg",
  },
  openGraph: {
    title: "Moxbnb - Locations et Expériences en Tunisie",
    description: "Plateforme nationale de locations de logements, expériences et services en Tunisie",
    url: "https://moxbnb.netlify.app",
    siteName: "Moxbnb",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Moxbnb - Locations et Expériences en Tunisie",
    description: "Plateforme nationale de locations de logements, expériences et services en Tunisie",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css"
          integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="
          crossOrigin="anonymous"
        />
      </head>
      <body
        className={`${jakarta.variable} ${plexArabic.variable} ${jetbrainsMono.variable} antialiased bg-background text-foreground`}
      >
        <SplashScreenWrapper>
          <LanguageProvider>
            <AuthProvider>
              {children}
              <Toaster />
            </AuthProvider>
          </LanguageProvider>
        </SplashScreenWrapper>
      </body>
    </html>
  );
}
