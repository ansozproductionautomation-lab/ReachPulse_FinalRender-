import { MessageSquareText } from "lucide-react";

// Shared frame for the login and first-run admin setup pages (Tailwind only, no CSS file).
export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen bg-white text-gray-900 md:grid-cols-[5fr_7fr]">
      {/* BRAND PANEL */}
      <aside className="flex flex-col justify-between gap-6 bg-emerald-700 p-6 text-white md:p-12">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
            <MessageSquareText size={22} strokeWidth={2.5} />
          </div>
          <span className="text-2xl font-bold tracking-tight">ReachPulse</span>
        </div>

        <p className="max-w-[15em] text-lg font-semibold leading-snug md:text-3xl">
          Send, track and answer every WhatsApp conversation from one dashboard.
        </p>
      </aside>

      {/* FORM */}
      <main className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm">
          <h1 className="mb-1.5 text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mb-7 text-gray-500">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  );
}