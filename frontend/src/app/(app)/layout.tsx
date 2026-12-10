"use client";

import { AppLocaleProvider } from "@/features/app-locale/app-locale-provider";
import { AuthGuard } from "@/features/auth/auth-guard";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppLocaleProvider>
      <div className="app-canvas">
        <AuthGuard>{children}</AuthGuard>
      </div>
    </AppLocaleProvider>
  );
}
