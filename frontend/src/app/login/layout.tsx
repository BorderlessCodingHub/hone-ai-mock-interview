import { getSiteLocale } from "@/features/site-locale/get-site-locale";
import { SiteLocaleProvider } from "@/features/site-locale/site-locale-provider";

export default async function LoginLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Read on the server so PT visitors get Portuguese HTML (no EN flash).
  const locale = await getSiteLocale();

  return (
    <SiteLocaleProvider initialLocale={locale}>{children}</SiteLocaleProvider>
  );
}
