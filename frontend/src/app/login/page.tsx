"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

import SignInForm from "@/components/auth/sign-in-form";
import { LoginHero } from "@/features/auth/login-hero";
import { useAuth } from "@/features/auth/session-provider";
import { useSiteLocale } from "@/features/site-locale/site-locale-provider";
import { SiteLocaleSwitcher } from "@/features/site-locale/site-locale-switcher";

export default function LoginPage() {
  const { isAuthenticated, isReady } = useAuth();
  const { t } = useSiteLocale();
  const router = useRouter();

  useEffect(() => {
    if (isReady && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isReady, isAuthenticated, router]);

  return (
    <div className="app-canvas">
      <main className="relative isolate min-h-dvh overflow-x-clip bg-[#fdfbf8] lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        {/* Phones: full-bleed photo that fades into the page. Desktop: a
            rounded panel on the left. */}
        <div className="absolute inset-x-0 top-0 -z-10 h-[68svh] lg:sticky lg:z-0 lg:h-dvh lg:p-4">
          <div className="relative size-full overflow-hidden lg:rounded-[2rem]">
            <LoginHero
              kind="photo"
              sizes="(min-width: 1024px) 52vw, 100vw"
              className="login-hero-settle absolute inset-0"
              mediaClassName="object-[58%_18%] lg:object-[58%_30%]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#fdfbf8]/70 to-transparent lg:hidden"
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-b from-transparent to-[#fdfbf8] lg:hidden"
            />
          </div>
        </div>

        <div className="mx-auto flex min-h-dvh w-full max-w-[460px] flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 lg:max-w-[520px] lg:px-12 lg:py-10">
          <header className="flex items-center justify-between gap-3">
            <Link
              href="/"
              aria-label={t.signIn.backToHome}
              className="inline-flex size-10 items-center justify-center rounded-full border border-white/70 bg-white/70 text-text-strong shadow-[0_6px_20px_-10px_rgba(23,19,17,0.35)] outline-none backdrop-blur-md transition-colors hover:bg-white focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 lg:border-border-subtle"
            >
              <ArrowLeft className="size-[18px]" aria-hidden="true" />
            </Link>
            <span className="instrument-serif text-[1.75rem] leading-none tracking-tight text-text-strong">
              Hone
            </span>
            <SiteLocaleSwitcher className="!bg-white/75 backdrop-blur-md" />
          </header>

          {/* Pushes the form to the bottom on phones, under the photo. */}
          <div className="min-h-[18svh] flex-1 lg:min-h-0" aria-hidden="true" />

          {/* Its own scrim, so the copy sits on the page colour whatever the
              screen height: the photo fades out just above the heading. */}
          <div className="relative -mx-5 bg-[linear-gradient(to_bottom,rgba(253,251,248,0.8),#fdfbf8_6rem)] px-5 pt-1 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-36 before:bg-gradient-to-b before:from-transparent before:to-[#fdfbf8]/80 sm:-mx-6 sm:px-6 lg:mx-0 lg:bg-none lg:px-0 lg:before:hidden">
            <SignInForm />
          </div>

          <div className="hidden flex-1 lg:block" aria-hidden="true" />
        </div>
      </main>
    </div>
  );
}
