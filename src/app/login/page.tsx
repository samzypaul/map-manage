import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckCircle2, MessageSquareText, Search } from "lucide-react";
import { getViewer } from "@/lib/session";
import { MapLogo, HubWordmark } from "@/components/layout/map-logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const viewer = await getViewer();
  const sp = await searchParams;
  const callbackUrl = typeof sp.callbackUrl === "string" ? sp.callbackUrl : "/";
  if (viewer) redirect(callbackUrl.startsWith("/") ? callbackUrl : "/");

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden border-r bg-card px-12 py-10 lg:flex">
        <div>
          <MapLogo height={44} priority />
          <HubWordmark className="mt-3 block" />
        </div>
        <div className="max-w-lg">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight text-map-charcoal-deep">
            One link to every MAP tool, dashboard, paper and abstract.
          </h1>
          <ul className="mt-8 space-y-4 text-[15px] text-muted-foreground">
            <li className="flex gap-3">
              <Search className="mt-0.5 size-5 shrink-0 text-map-charcoal" />
              Find any project in seconds: search, filter, or just ask the MAP Assistant.
            </li>
            <li className="flex gap-3">
              <MessageSquareText className="mt-0.5 size-5 shrink-0 text-map-charcoal" />
              Review each version in one place: open the tool, read the abstract, leave recommendations.
            </li>
            <li className="flex gap-3">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-map-charcoal" />
              Formal sign off with a clear record of who approved what, and when.
            </li>
          </ul>
        </div>
        <div className="flex items-center gap-2" aria-hidden>
          <span className="h-1.5 w-16 rounded-full bg-map-stone" />
          <span className="h-1.5 w-16 rounded-full bg-map-gold" />
          <span className="h-1.5 w-16 rounded-full bg-map-charcoal" />
        </div>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <MapLogo height={36} priority />
            <HubWordmark className="mt-2 block" />
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-map-charcoal-deep">Sign in</h2>
          <p className="mt-1 mb-6 text-sm text-muted-foreground">Malaria Atlas Project internal hub</p>
          <LoginForm callbackUrl={callbackUrl} />
        </div>
      </section>
    </main>
  );
}
