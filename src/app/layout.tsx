import type { Metadata } from "next";
import Link from "next/link";
import { DemoTour } from "@/components/DemoTour";
import { Logo } from "@/components/Logo";
import "./globals.css";

export const metadata: Metadata = {
  title: "Motorheads Union: buy cars & bikes together",
  description: "Group-buying for cars and motorcycles in India. Pool up, let dealers compete, compare true on-road prices.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">
        <div className="bg-violet-700 px-4 py-1.5 text-center text-xs font-medium text-white">
          Concept demo: dealers, other buyers, replies and AI answers are all simulated. Open ▶ Demo tour (bottom right) for a walkthrough.
        </div>
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
          <nav className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
            <Link href="/" className="group flex items-center gap-2.5 text-slate-900">
              <Logo className="h-8 w-8 transition-transform duration-500 group-hover:rotate-[144deg]" />
              <span className="text-lg font-extrabold uppercase leading-none tracking-tight">
                Motorheads <span className="text-orange-600">Union</span>
              </span>
            </Link>
            <div className="flex gap-5 text-sm font-medium text-slate-600">
              <Link href="/pools" className="hover:text-slate-900">Browse pools</Link>
              <Link href="/me" className="hover:text-slate-900">My pools</Link>
              <Link href="/dealer" className="hover:text-slate-900">Dealer portal</Link>
            </div>
          </nav>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
          Local demo. All dealers and buyers are fictional; prices, road tax and insurance figures are indicative estimates.{" "}
          Vehicle photos: Wikimedia Commons, <Link href="/credits" className="underline hover:text-slate-700">see credits</Link>.
        </footer>
        <DemoTour />
      </body>
    </html>
  );
}
