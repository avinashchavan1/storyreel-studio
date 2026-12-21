import clsx from "clsx";
import { Activity, BadgeCheck, GalleryHorizontal, BarChart3, BookOpen, CalendarRange, Clapperboard, Home, Inbox, KanbanSquare, Library, Lightbulb, ListOrdered, LogOut, MonitorPlay, Plug, Radar, Settings, TrendingUp, Users, type LucideIcon } from "lucide-react";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { setPeerLayer } from "../lib/bestTime";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useSession } from "./Auth";
import WorkBar, { useLive } from "./WorkBar";
import HealthBanner from "./HealthBanner";
import { CHANNEL } from "../lib/channel";
import { useForYou } from "../pages/ForYou";

// Navigation: five hubs (owner, Dec 4 2026). Each hub has its pages; the sidebar lists them all, a phone shows the hub's pages as tabs
// under the header and the five hubs in the bottom bar.
type Page = { to: string; label: string; icon: LucideIcon; end?: boolean; also?: RegExp };
type Hub = { key: string; label: string; icon: LucideIcon; pages: Page[] };
export const HUBS: Hub[] = [
  { key: "home", label: "Home", icon: Home, pages: [
    { to: "/", label: "Overview", icon: Home, end: true },
    { to: "/for-you", label: "For you", icon: Inbox },
    { to: "/live", label: "Live studio", icon: Activity } ] },
  { key: "pipeline", label: "Pipeline", icon: KanbanSquare, pages: [
    { to: "/reels", label: "Board", icon: Clapperboard, also: /^\/reels\// },
    { to: "/timeline", label: "Calendar", icon: CalendarRange },
    { to: "/plan", label: "Up next", icon: ListOrdered },
    { to: "/carousels", label: "Carousels", icon: GalleryHorizontal },
    { to: "/ideas", label: "Ideas", icon: Lightbulb } ] },
  { key: "analytics", label: "Analytics", icon: BarChart3, pages: [
    { to: "/analytics", label: "Overview", icon: TrendingUp },
    { to: "/stats", label: "Reel stats", icon: BarChart3 },
    { to: "/best-time", label: "Best time", icon: Radar } ] },
  { key: "library", label: "Library", icon: Library, pages: [
    { to: "/longform", label: "Long-form", icon: MonitorPlay },
    { to: "/world", label: "Cast & world", icon: Users },
    { to: "/profiles", label: "Profiles", icon: BadgeCheck } ] },
  { key: "settings", label: "Settings", icon: Settings, pages: [
    { to: "/settings", label: "Connections & team", icon: Plug },
    { to: "/docs", label: "Style & docs", icon: BookOpen, also: /^\/docs\// },
    { to: "/carousel-styles", label: "Carousel styles", icon: GalleryHorizontal } ] },
];
const matches = (p: Page, path: string) => (p.end ? path === p.to : path === p.to || path.startsWith(p.to + "/")) || !!p.also?.test(path);
export const hubOf = (path: string) => HUBS.find((h) => h.pages.some((p) => matches(p, path))) ?? HUBS[0];

export default function Layout() {
  const session = useSession();
  const { pathname } = useLocation();
  const hub = hubOf(pathname);
  const live = useLive();
  // similar-channels layer for every best-time decision in the app (Timeline auto-fill, Post everywhere, Stats panel)
  const tm = useQuery({ queryKey: ["timing_model"], staleTime: 30 * 60e3, queryFn: async () => { const { data } = await supabase.from("timing_model").select("platform,grid,parts"); return data ?? []; } });
  useEffect(() => { if (tm.data) setPeerLayer(tm.data as never); }, [tm.data]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  const todo = useForYou().items.filter((i) => i.pri < 3).length;   // badge: things to do first / soon
  const Count = ({ n, phone }: { n: number; phone?: boolean }) => n ? <span className={clsx("rounded-full bg-vermilion px-1.5 text-[10px] font-bold leading-4 text-white", phone ? "absolute -right-2.5 -top-1" : "ml-auto")}>{n}</span> : null;
  const Dot = ({ phone }: { phone?: boolean }) => live.on ? (
    <span className={clsx("relative flex h-2 w-2", phone ? "absolute -right-1 top-0" : "ml-auto")} title={live.waiting ? "Claude is waiting for you" : "Claude is working"}>
      <span className={clsx("absolute inline-flex h-full w-full animate-ping rounded-full opacity-75", live.waiting ? "bg-amber-400" : "bg-emerald-400")} /><span className={clsx("relative inline-flex h-2 w-2 rounded-full", live.waiting ? "bg-amber-400" : "bg-emerald-400")} />
    </span>) : null;

  return (
    <div className="flex min-h-full bg-night-950 text-parchment">
      {/* desktop: sidebar with every hub and its pages */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/5 bg-[#08071299] p-4 lg:flex">
        <div className="px-2 pb-4 pt-1"><Brand /></div>
        <nav className="grid flex-1 content-start gap-3.5 overflow-y-auto pr-1" aria-label="Main">
          {HUBS.map((h) => (
            <div key={h.key}>
              <div className={clsx("mb-1 flex items-center gap-2 px-2 text-[10px] font-bold uppercase tracking-[0.2em]", h.key === hub.key ? "text-gold" : "text-parchment/40")}><h.icon size={12} /> {h.label}</div>
              <div className="grid gap-0.5">
                {h.pages.map((p) => {
                  const on = matches(p, pathname);
                  return (
                    <NavLink key={p.to} to={p.to} end={p.end} className={clsx("group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13.5px] font-medium transition",
                      on ? "bg-gold/15 text-gold ring-1 ring-gold/25" : "text-parchment/70 hover:bg-white/5 hover:text-parchment")}>
                      <p.icon size={16} className={on ? "text-gold" : "text-parchment/45 group-hover:text-parchment/80"} /> {p.label}
                      {p.to === "/for-you" && <Count n={todo} />}{p.to === "/live" && <Dot />}
                    </NavLink>);
                })}
              </div>
            </div>
          ))}
        </nav>
        <Footer email={session?.user.email} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-20 lg:hidden">
          <header className="flex items-center justify-between border-b border-white/5 bg-night-950/90 px-4 py-2.5 backdrop-blur" style={{ paddingTop: "max(10px, env(safe-area-inset-top))" }}>
            <Brand small />
            <NavLink to="/live" aria-label="Live studio" className="flex items-center gap-1.5 rounded-full bg-white/5 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-parchment/70 ring-1 ring-white/10">
              <span className={clsx("h-2 w-2 rounded-full", live.on ? (live.waiting ? "bg-amber-400" : "animate-pulse bg-emerald-400") : "bg-parchment/30")} />{live.on ? (live.waiting ? "Needs you" : "Live") : "Idle"}
            </NavLink>
          </header>
          {/* phone: this hub's pages as tabs */}
          {hub.pages.length > 1 && (
            <nav className="flex gap-1 overflow-x-auto border-b border-white/5 bg-night-950/90 px-3 py-2 backdrop-blur [scrollbar-width:none]" aria-label={`${hub.label} pages`}>
              {hub.pages.map((p) => (
                <NavLink key={p.to} to={p.to} end={p.end} className={() => clsx("flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold transition",
                  matches(p, pathname) ? "bg-gold text-night-950" : "bg-white/5 text-parchment/70")}>
                  {p.label}{p.to === "/for-you" && todo > 0 && <span className="rounded-full bg-vermilion px-1.5 text-[10px] leading-4 text-white">{todo}</span>}
                </NavLink>
              ))}
            </nav>
          )}
          <WorkBar />
        </div>
        <div className="hidden lg:block"><WorkBar /></div>
        <HealthBanner />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:py-9"><Outlet /></main>

        {/* phone: the five hubs in thumb reach */}
        <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-white/10 bg-night-950/95 backdrop-blur lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }} aria-label="Hubs">
          {HUBS.map((h) => (
            <NavLink key={h.key} to={h.pages[0].to} end={h.pages[0].end} className={() => clsx("flex flex-col items-center gap-0.5 pb-2 pt-2.5 text-[10.5px] font-semibold", h.key === hub.key ? "text-gold" : "text-parchment/55")}>
              <span className={clsx("relative rounded-full px-3 py-0.5 transition", h.key === hub.key && "bg-gold/15")}><h.icon size={21} />{h.key === "home" && (todo ? <Count n={todo} phone /> : <Dot phone />)}</span>{h.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}

const Brand = ({ small }: { small?: boolean }) => (
  <NavLink to="/" className="flex items-center gap-3">
    <img src={__APP_ICON__} alt="" className={clsx("rounded-lg", small ? "h-8 w-8" : "h-9 w-9")} />
    <div className="leading-tight">
      <div className="text-[9px] font-bold uppercase tracking-[0.3em] text-gold">Studio</div>
      <div className="whitespace-nowrap font-display text-base font-extrabold tracking-wider">{CHANNEL.name}</div>
    </div>
  </NavLink>
);

const Footer = ({ email }: { email?: string }) => (
  <div className="mt-4 flex items-center gap-2 border-t border-white/5 px-2 pt-4 text-xs text-parchment/50">
    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gold/15 font-bold uppercase text-gold">{email?.[0] ?? "?"}</span>
    <span className="min-w-0 flex-1 truncate" title={email}>{email}</span>
    <button onClick={() => supabase.auth.signOut()} aria-label="Sign out" title="Sign out" className="rounded-md p-1.5 hover:bg-white/5 hover:text-parchment"><LogOut size={15} /></button>
  </div>
);
