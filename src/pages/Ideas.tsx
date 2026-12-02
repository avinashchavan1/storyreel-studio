import { ArrowUpRight, Check, Lightbulb, RotateCcw, Sparkles, Trash2, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Card, Empty, ErrorNote, Spinner, fmtDate } from "../components/ui";
import { supabase } from "../lib/supabase";
import { useAddReel, useIdeaMutations, useIdeas, useReels, type Idea, type IdeaScore } from "../lib/api";
import { SERIES_ID, W } from "../lib/channel";

const tagsOf = (s: string) => [...new Set((s.match(/#[\p{L}\p{N}_-]+/gu) ?? []).map((t) => t.slice(1).toLowerCase()))];

export default function Ideas() {
  const ideas = useIdeas();
  const { add } = useIdeaMutations();
  const [text, setText] = useState("");
  type View = "picks" | "approved" | "new" | "promoted" | "dropped";
  const [view, setView] = useState<View>("picks");
  const [tag, setTag] = useState<string | null>(null);
  const [scr, setScr] = useState<string | null>(null);
  const isPick = (i: Idea) => i.source === "claude";
  const inView = (i: Idea, v: View) => v === "picks" ? isPick(i) && i.status === "new" : v === "new" ? !isPick(i) && i.status === "new" : i.status === v;
  const box = useRef<HTMLTextAreaElement>(null);
  const rows = useMemo(() => { const r = (ideas.data ?? []).filter((i) => inView(i, view) && (!tag || i.tags.includes(tag)) && (!scr || i.scripture === scr));
    return view === "picks" || view === "approved" ? [...r].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)) : r; }, [ideas.data, view, tag, scr]);   // eslint-disable-line react-hooks/exhaustive-deps
  const allTags = useMemo(() => view === "picks" ? [] : [...new Set((ideas.data ?? []).filter((i) => inView(i, view)).flatMap((i) => i.tags))].sort(), [ideas.data, view]);   // eslint-disable-line react-hooks/exhaustive-deps
  const scriptures = useMemo(() => [...new Set((ideas.data ?? []).filter((i) => inView(i, view) && i.scripture).map((i) => i.scripture as string))].sort(), [ideas.data, view]);   // eslint-disable-line react-hooks/exhaustive-deps
  const count = (v: View) => (ideas.data ?? []).filter((i) => inView(i, v)).length;
  const save = async () => { const body = text.trim(); if (!body) return; await add.mutateAsync({ body, tags: tagsOf(body) }); setText(""); box.current?.focus(); };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-wide">Ideas</h1>
        <p className="mt-1 text-sm text-ink-soft dark:text-parchment/60">Claude's picks: story ideas from the scriptures, scored for how far they could travel. Tick <b>Make this</b> on the ones you want next. Your own notes: {W.idea}; add <code>#tags</code> to group them.</p>
      </div>
      <Card>
        <form onSubmit={(e) => { e.preventDefault(); save(); }} className="grid gap-2">
          <textarea ref={box} id="idea-body" value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={4000} aria-label="New idea"
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); } }}
            placeholder="e.g. Did the hero really do this? Check book 6, chapter 61 #hero #mythbuster"
            className="w-full rounded-xl border border-parchment-deep bg-white/80 px-3 py-2.5 text-[15px] outline-none focus:border-gold dark:border-night-700 dark:bg-night-950" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-ink-soft dark:text-parchment/60">{text.length > 0 ? `${text.length}/4000 · ` : ""}Ctrl/⌘ + Enter to save{tagsOf(text).length ? ` · tags: ${tagsOf(text).join(", ")}` : ""}</span>
            <Button type="submit" variant="primary" disabled={add.isPending || !text.trim()}><Lightbulb size={15} /> {add.isPending ? "Saving…" : "Save idea"}</Button>
          </div>
          {add.error && <p className="text-sm text-vermilion">{(add.error as Error).message}</p>}
        </form>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        {(["picks", "approved", "new", "promoted", "dropped"] as const).map((s) => (
          <button key={s} onClick={() => { setView(s); setTag(null); setScr(null); }} aria-pressed={view === s}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${view === s ? "bg-night-800 text-parchment dark:bg-gold dark:text-night-950" : "border border-parchment-deep text-ink-soft dark:border-night-700"}`}>
            {s === "picks" ? "Claude's picks" : s === "approved" ? "Make next" : s === "new" ? "My notes" : s === "promoted" ? "In the plan" : "Dropped"} · {count(s)}
          </button>
        ))}
        {scriptures.length > 1 && scriptures.map((x) => <button key={x} onClick={() => setScr(scr === x ? null : x)} aria-pressed={scr === x} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${scr === x ? "bg-gold text-night-950" : "bg-black/5 text-ink-soft dark:bg-white/10 dark:text-parchment/70"}`}>{x}</button>)}
        {allTags.map((t) => <button key={t} onClick={() => setTag(tag === t ? null : t)} aria-pressed={tag === t} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tag === t ? "bg-gold text-night-950" : "bg-black/5 text-ink-soft dark:bg-white/10 dark:text-parchment/70"}`}>#{t}</button>)}
      </div>

      {ideas.isLoading ? <Spinner size="sm" /> : ideas.error ? <ErrorNote error={ideas.error} /> : rows.length === 0 ? <Empty>{view === "new" ? "No ideas yet. Write the first one above." : view === "picks" ? "No picks waiting. Claude adds scored ideas from the scriptures here." : view === "approved" ? "Nothing approved yet. Tick 'Make this' on a pick." : "Nothing here."}</Empty> : (
        <ul className="grid gap-2">{rows.map((i) => isPick(i) && i.status !== "promoted" ? <PickRow key={i.id} idea={i} rank={view === "picks" ? rows.indexOf(i) + 1 : 0} /> : <IdeaRow key={i.id} idea={i} />)}</ul>
      )}
    </div>
  );
}

function IdeaRow({ idea }: { idea: Idea }) {
  const { update, remove } = useIdeaMutations();
  const reels = useReels();
  const addReel = useAddReel();
  const [err, setErr] = useState("");
  const reel = reels.data?.find((r) => r.id === idea.reel_id);
  const promote = async () => {
    setErr("");
    try {
      const all = reels.data ?? [];
      const code = "A" + String(Math.max(0, ...all.map((r) => parseInt(r.code.slice(1)) || 0)) + 1).padStart(2, "0");
      const planNo = Math.max(0, ...all.map((r) => r.plan_no ?? 0)) + 1;
      const first = idea.body.split("\n")[0].replace(/#[\p{L}\p{N}_-]+/gu, "").trim().slice(0, 120) || "New idea";
      await addReel.mutateAsync({ series_id: SERIES_ID, code, title: first, kind: idea.tags.includes("mythbuster") ? "myth_buster" : null, source_ref: "", plan_note: idea.body, plan_no: planNo });
      const { data } = await supabase.from("reels").select("id").eq("series_id", SERIES_ID).eq("code", code).single();
      await update.mutateAsync({ id: idea.id, patch: { status: "promoted", reel_id: data?.id ?? null } });
    } catch (e) { setErr((e as Error).message); }
  };
  return (
    <li className="rounded-xl border border-parchment-deep bg-white/80 p-3 dark:border-night-700 dark:bg-night-900">
      <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{idea.body}</p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-ink-soft dark:text-parchment/60">{fmtDate(idea.created_at)}{idea.created_by ? ` · ${idea.created_by.split("@")[0]}` : ""}
          {reel && <> · <Link to={`/reels/${reel.code}`} className="font-semibold text-gold-deep underline dark:text-gold">{reel.code} in the plan</Link></>}</span>
        <span className="flex flex-wrap gap-1.5">
          {idea.status === "new" && <Button size="sm" variant="primary" disabled={addReel.isPending} onClick={promote}><ArrowUpRight size={14} /> Promote to plan</Button>}
          {idea.status === "new" && <Button size="sm" variant="ghost" onClick={() => update.mutate({ id: idea.id, patch: { status: "dropped" } })}><X size={14} /> Drop</Button>}
          {idea.status === "dropped" && <Button size="sm" onClick={() => update.mutate({ id: idea.id, patch: { status: "new" } })}><RotateCcw size={14} /> Back to inbox</Button>}
          <Button size="sm" variant="danger" aria-label="Delete idea" onClick={() => { if (confirm("Delete this idea?")) remove.mutate(idea.id); }}><Trash2 size={14} /></Button>
        </span>
      </div>
      {err && <p className="mt-1 text-sm text-vermilion">{err}</p>}
    </li>
  );
}

// a scored idea from the bank (studio/ideas/<scripture>.json → scripts/idea_bank.py)
const PARTS: [keyof IdeaScore, string][] = [["surprise", "Surprise"], ["fame", "Famous story"], ["emotion", "Emotion"], ["festival", "Festival fit"], ["proof", "Verse to show"], ["fit", "Fits the channel"]];
function PickRow({ idea, rank }: { idea: Idea; rank: number }) {
  const { update } = useIdeaMutations();
  const sc = idea.score ?? 0, tone = sc >= 80 ? "bg-emerald-600 text-white" : sc >= 65 ? "bg-gold text-night-950" : "bg-black/10 text-ink dark:bg-white/15 dark:text-parchment";
  const set = (status: Idea["status"]) => update.mutate({ id: idea.id, patch: { status } });
  return (
    <li className="rounded-xl border border-parchment-deep bg-white/80 p-3 dark:border-night-700 dark:bg-night-900">
      <div className="flex items-start gap-3">
        <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl text-lg font-extrabold tabular-nums ${tone}`} title="Virality score (0-100)">{sc}</div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold uppercase tracking-wide text-ink-soft dark:text-parchment/60">{rank ? `#${rank} · ` : ""}{idea.scripture}{idea.ref ? ` · ${idea.ref}` : ""}</div>
          <div className="text-[16px] font-bold leading-snug">{idea.title}</div>
          {idea.hook && <div className="mt-0.5 text-[15px] italic text-ink-soft dark:text-parchment/80">“{idea.hook}”</div>}
          {idea.why && <p className="mt-1 text-sm leading-relaxed">{idea.why}</p>}
          {idea.score_parts && <div className="mt-2 flex flex-wrap gap-1.5">{PARTS.filter(([k]) => idea.score_parts?.[k] !== undefined).map(([k, l]) => (
            <span key={k} className="rounded-full bg-black/5 px-2 py-0.5 text-[11px] font-semibold text-ink-soft dark:bg-white/10 dark:text-parchment/70">{l} {idea.score_parts?.[k]}/5</span>))}</div>}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap justify-end gap-1.5">
        {idea.status === "new" && <><Button size="sm" variant="primary" disabled={update.isPending} onClick={() => set("approved")}><Check size={14} /> Make this</Button>
          <Button size="sm" variant="ghost" onClick={() => set("dropped")}><X size={14} /> Drop</Button></>}
        {idea.status === "approved" && <><span className="mr-auto flex items-center gap-1 text-sm font-semibold text-emerald-700 dark:text-emerald-400"><Sparkles size={14} /> Approved: Claude makes it next</span>
          <Button size="sm" onClick={() => set("new")}><RotateCcw size={14} /> Undo</Button></>}
        {idea.status === "dropped" && <Button size="sm" onClick={() => set("new")}><RotateCcw size={14} /> Back to picks</Button>}
      </div>
    </li>
  );
}
