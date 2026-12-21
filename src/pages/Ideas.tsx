import { Check, Lightbulb, RotateCcw, Search, Sparkles, Trash2, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Card, Empty, ErrorNote, Spinner, fmtDate } from "../components/ui";
import { useIdeaMutations, useIdeas, useReels, type EngageScore, type Idea, type IdeaScore } from "../lib/api";

const tagsOf = (s: string) => [...new Set((s.match(/#[\p{L}\p{N}_-]+/gu) ?? []).map((t) => t.slice(1).toLowerCase()))];

export default function Ideas() {
  const ideas = useIdeas();
  const { add } = useIdeaMutations();
  const [text, setText] = useState("");
  type View = "new" | "research" | "approved" | "dropped";
  const [view, setView] = useState<View>("new");
  const [filters, setFilters] = useState(false);
  const [tag, setTag] = useState<string | null>(null);
  const [scr, setScr] = useState<string | null>(null);
  const isPick = (i: Idea) => i.source === "claude";
  // owner, Dec 20 2026: Ideas (inbox: Claude's ideas + your notes) → you Approve or Reject → Approved / Rejected.
  // Claude makes reels only from Approved; a made idea leaves this page for the Board (the row stays in the DB as promoted).
  // An owner note Claude accepted into the bank is shown once, as the bank idea.
  const inView = (i: Idea, v: View) => i.status === v && !(i.source !== "claude" && i.review === "accepted");
  const madeCount = (ideas.data ?? []).filter((i) => i.status === "promoted").length;
  const box = useRef<HTMLTextAreaElement>(null);
  const rows = useMemo(() => { const r = (ideas.data ?? []).filter((i) => inView(i, view) && (!tag || i.tags.includes(tag)) && (!scr || i.scripture === scr));
    return view !== "dropped" ? [...r].sort((a, b) => Number(isPick(a)) - Number(isPick(b)) || (b.priority ?? b.score ?? 0) - (a.priority ?? a.score ?? 0) || (b.score ?? 0) - (a.score ?? 0)) : r; }, [ideas.data, view, tag, scr]);   // eslint-disable-line react-hooks/exhaustive-deps
  const allTags = useMemo(() => [...new Set((ideas.data ?? []).filter((i) => inView(i, view)).flatMap((i) => i.tags))].sort(), [ideas.data, view]);   // eslint-disable-line react-hooks/exhaustive-deps
  const scriptures = useMemo(() => [...new Set((ideas.data ?? []).filter((i) => inView(i, view) && i.scripture).map((i) => i.scripture as string))].sort(), [ideas.data, view]);   // eslint-disable-line react-hooks/exhaustive-deps
  const count = (v: View) => (ideas.data ?? []).filter((i) => inView(i, v)).length;
  const save = async () => { const body = text.trim(); if (!body) return; await add.mutateAsync({ body, tags: tagsOf(body) }); setText(""); box.current?.focus(); };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-wide">Ideas</h1>
        <p className="mt-1 text-sm text-parchment/55"><b>Ideas</b>: new story ideas from Claude and from you, waiting for your call. Each shows Claude's verdict from our own results. <b>Approve</b> sends it to <b>Approved</b>: Claude makes reels only from there, and once a reel is made the idea moves to the <Link to="/reels" className="font-semibold underline">Board</Link>{madeCount ? ` (${madeCount} so far)` : ""}. <b>Reject</b> sends it to <b>Rejected</b> (Restore brings it back). Not sure? <b>Research more</b> sends it to <b>Asked Claude</b> with your feedback: Claude digs deeper at the next session, answers on the idea, and you decide. Claude's ideas are stories from the scriptures, scored for how far they could travel. Each has a <b>virality</b> score and an <b>engage</b> score (will people comment, debate, share, save it?); the best of both go first. <b>Add your own story</b> below: Claude reads the text for it, scores it and adds it to the bank at the next session (or tells you why not). Add <code>#tags</code> to group your notes.</p>
      </div>
      <Card>
        <form onSubmit={(e) => { e.preventDefault(); save(); }} className="grid gap-2">
          <textarea ref={box} id="idea-body" value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={4000} aria-label="New idea"
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); } }}
            placeholder="Add a story: e.g. Did Lord Shiva really drink the poison for the gods? Where is it in the Bhagavata? #shiva #mythbuster"
            className="w-full rounded-xl border border-white/10 bg-white/[.03] px-3 py-2.5 text-[15px] outline-none focus:border-gold " />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-parchment/55">{text.length > 0 ? `${text.length}/4000 · ` : ""}Ctrl/⌘ + Enter to save{tagsOf(text).length ? ` · tags: ${tagsOf(text).join(", ")}` : ""}</span>
            <Button type="submit" variant="primary" disabled={add.isPending || !text.trim()}><Lightbulb size={15} /> {add.isPending ? "Saving…" : "Add story"}</Button>
          </div>
          {add.error && <p className="text-sm text-vermilion">{(add.error as Error).message}</p>}
        </form>
      </Card>

      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
        <div className="inline-flex rounded-xl bg-white/5 p-0.5 ring-1 ring-white/10" role="tablist">
        {(["new", "research", "approved", "dropped"] as const).map((s) => (
          <button key={s} role="tab" onClick={() => { setView(s); setTag(null); setScr(null); }} aria-selected={view === s}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold ${view === s ? "bg-gold text-night-950" : "text-parchment/60 hover:text-parchment"}`}>
            {s === "new" ? "Ideas" : s === "research" ? "Asked Claude" : s === "approved" ? "Approved" : "Rejected"} <span className="tabular opacity-70">{count(s)}</span>
          </button>
        ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {scriptures.length > 1 && <select value={scr ?? ""} onChange={(e) => setScr(e.target.value || null)} aria-label="Scripture"
          className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-sm font-semibold text-parchment/80 outline-none focus:border-gold">
          <option value="">All scriptures</option>{scriptures.map((x) => <option key={x} value={x}>{x}</option>)}</select>}
        {allTags.length > 0 && <button onClick={() => { setFilters(!filters); if (filters) setTag(null); }} aria-expanded={filters}
          className={`rounded-lg px-2.5 py-1.5 text-sm font-semibold ${filters || tag ? "bg-gold/20 text-gold" : "bg-white/5 text-parchment/70"}`}>#Tags{tag ? `: ${tag}` : ""}</button>}
      </div>
      {filters && <div className="-mt-3 flex flex-wrap items-center gap-1.5">
        {allTags.map((t) => <button key={t} onClick={() => setTag(tag === t ? null : t)} aria-pressed={tag === t} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tag === t ? "bg-gold text-night-950" : "bg-white/5 text-ink-soft dark:text-parchment/70"}`}>#{t}</button>)}
      </div>}

      {ideas.isLoading ? <Spinner size="sm" /> : ideas.error ? <ErrorNote error={ideas.error} /> : rows.length === 0 ? <Empty>{view === "new" ? "Nothing waiting for you. Add a story above; Claude also adds scored ideas from the scriptures here." : view === "research" ? "Nothing sent to Claude. Press 'Research more' on an idea to ask Claude to look deeper." : view === "approved" ? "Nothing approved yet. Approve ideas in the Ideas tab." : "Nothing rejected."}</Empty> : (
        <ul className="grid gap-2">{rows.map((i) => isPick(i) && i.status !== "promoted" ? <PickRow key={i.id} idea={i} rank={view !== "dropped" ? rows.filter(isPick).indexOf(i) + 1 : 0} /> : <IdeaRow key={i.id} idea={i} />)}</ul>
      )}
    </div>
  );
}

function IdeaRow({ idea }: { idea: Idea }) {
  const { remove } = useIdeaMutations();
  const reels = useReels();
  const reel = reels.data?.find((r) => r.id === idea.reel_id);
  return (
    <li className="rounded-2xl bg-white/[.025] p-3.5 ring-1 ring-white/5 transition hover:ring-gold/30">
      <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{idea.body}</p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-parchment/55"><span className="mr-1.5 rounded bg-gold/20 px-1.5 py-0.5 font-semibold text-gold">Your note</span>{fmtDate(idea.created_at)}{idea.created_by ? ` · ${idea.created_by.split("@")[0]}` : ""}
          {reel && <> · <Link to={`/reels/${reel.code}`} className="font-semibold text-gold-deep underline dark:text-gold">{reel.code} in the plan</Link></>}</span>
        <Review idea={idea} />
      </div>
      <ResearchBox idea={idea} />
      <Actions idea={idea} extra={<Button size="sm" variant="danger" aria-label="Delete idea" onClick={() => { if (confirm("Delete this note?")) remove.mutate(idea.id); }}><Trash2 size={14} /></Button>} />
    </li>
  );
}

// "Research more" (owner, Dec 20 2026): the owner's feedback and Claude's answer (idea_bank.py research / answer)
function ResearchBox({ idea }: { idea: Idea }) {
  if (!idea.research_ask) return null;
  return (
    <div className="mt-2 grid gap-1.5 rounded-xl bg-sky-500/[.07] p-2.5 text-sm ring-1 ring-sky-500/20">
      <div><span className="font-semibold text-sky-400">You asked{idea.research_asked_at ? ` ${fmtDate(idea.research_asked_at)}` : ""}:</span> {idea.research_ask}</div>
      {idea.research_answer ? <div className="whitespace-pre-wrap leading-relaxed"><span className="font-semibold text-emerald-400">Claude's research{idea.research_answered_at ? ` ${fmtDate(idea.research_answered_at)}` : ""}:</span> {idea.research_answer}</div>
        : <div className="text-amber-500">⏳ Waiting for Claude (next session)</div>}
    </div>);
}

// Approve / Reject (Ideas), Back to Ideas / Reject (Approved), Restore (Rejected): the same for Claude's ideas and your notes
function Actions({ idea, extra }: { idea: Idea; extra?: React.ReactNode }) {
  const { update } = useIdeaMutations();
  const [asking, setAsking] = useState(false), [why, setWhy] = useState("");
  const [researching, setResearching] = useState(false), [ask, setAsk] = useState("");
  const set = (patch: Partial<Idea>) => update.mutate({ id: idea.id, patch });
  const sendResearch = () => { if (!ask.trim()) return; set({ status: "research", research_ask: ask.trim().slice(0, 1000), research_asked_at: new Date().toISOString(), research_answer: null, research_answered_at: null }); setResearching(false); setAsk(""); };
  if (researching) return (
    <form className="mt-2 grid gap-1.5" onSubmit={(e) => { e.preventDefault(); sendResearch(); }}>
      <textarea autoFocus value={ask} onChange={(e) => setAsk(e.target.value)} maxLength={1000} rows={2}
        placeholder="Your feedback or question for Claude: e.g. Is this really in the text? Is there a stronger hook? Would people know this person?"
        className="w-full rounded-lg bg-black/5 px-2.5 py-1.5 text-sm ring-1 ring-white/10 dark:bg-white/5" />
      <div className="flex justify-end gap-1.5">
        <Button size="sm" variant="primary" type="submit" disabled={update.isPending || !ask.trim()}><Search size={14} /> Send to Claude</Button>
        <Button size="sm" variant="ghost" type="button" onClick={() => { setResearching(false); setAsk(""); }}>Cancel</Button>
      </div>
    </form>);
  const reject = () => { set({ status: "dropped", reject_reason: why.trim().slice(0, 300) || null, rejected_at: new Date().toISOString() }); setAsking(false); setWhy(""); };
  if (asking) return (
    <form className="mt-2 flex flex-wrap items-center justify-end gap-1.5" onSubmit={(e) => { e.preventDefault(); reject(); }}>
      <input autoFocus value={why} onChange={(e) => setWhy(e.target.value)} maxLength={300} placeholder="Why? (optional, helps Claude skip similar ideas)"
        className="min-w-0 flex-1 rounded-lg bg-black/5 px-2.5 py-1.5 text-sm ring-1 ring-white/10 dark:bg-white/5" />
      <Button size="sm" variant="danger" type="submit" disabled={update.isPending}><X size={14} /> Reject</Button>
      <Button size="sm" variant="ghost" type="button" onClick={() => { setAsking(false); setWhy(""); }}>Cancel</Button>
    </form>);
  return (
    <div className="mt-2 flex flex-wrap items-center justify-end gap-1.5">
      {idea.status === "approved" && <span className="mr-auto flex items-center gap-1 text-sm font-semibold text-emerald-400"><Sparkles size={14} /> Approved: Claude makes it next</span>}
      {idea.status === "dropped" && <span className="mr-auto text-sm text-parchment/55">Rejected{idea.rejected_at ? ` ${fmtDate(idea.rejected_at)}` : ""}{idea.reject_reason ? `: “${idea.reject_reason}”` : ""}. Claude won't suggest this story again.</span>}
      {(idea.status === "new" || idea.status === "research") && <Button size="sm" variant="primary" disabled={update.isPending} onClick={() => set({ status: "approved" })}><Check size={14} /> Approve</Button>}
      {idea.status === "approved" && <Button size="sm" variant="ghost" disabled={update.isPending} onClick={() => set({ status: "new" })}><RotateCcw size={14} /> Back to Ideas</Button>}
      {(idea.status === "new" || idea.status === "approved" || (idea.status === "research" && idea.research_answer)) && <Button size="sm" variant="ghost" onClick={() => setResearching(true)}><Search size={14} /> {idea.research_answer ? "Ask again" : "Research more"}</Button>}
      {(idea.status === "new" || idea.status === "approved" || idea.status === "research") && <Button size="sm" variant="ghost" onClick={() => setAsking(true)}><X size={14} /> Reject</Button>}
      {idea.status === "dropped" && <Button size="sm" onClick={() => set({ status: "new", reject_reason: null, rejected_at: null })}><RotateCcw size={14} /> Restore</Button>}
      {extra}
    </div>);
}

// a scored idea from the bank (studio/ideas/<scripture>.json → scripts/idea_bank.py)
const PARTS: [keyof IdeaScore, string][] = [["surprise", "Surprise"], ["fame", "Famous story"], ["emotion", "Emotion"], ["festival", "Festival fit"], ["proof", "Verse to show"], ["fit", "Fits the channel"]];
function PickRow({ idea, rank }: { idea: Idea; rank: number }) {
  const sc = idea.score ?? 0, tone = sc >= 80 ? "bg-emerald-600 text-white" : sc >= 65 ? "bg-gold text-night-950" : "bg-white/10 text-parchment";
  return (
    <li className="rounded-2xl bg-white/[.025] p-3.5 ring-1 ring-white/5 transition hover:ring-gold/30">
      <div className="flex items-start gap-3">
        <div className="grid shrink-0 gap-1">
          <div className={`grid h-12 w-12 place-items-center rounded-xl text-lg font-extrabold tabular-nums ${tone}`} title="Virality score (0-100)">{sc}</div>
          {idea.engage != null && <div className="grid h-7 w-12 place-items-center rounded-lg bg-sky-600/80 text-xs font-extrabold tabular-nums text-white" title="Engage score (0-100): comments, debate, shares, saves">💬 {idea.engage}</div>}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold uppercase tracking-wide text-parchment/55">{rank ? `#${rank} · ` : ""}{idea.scripture}{idea.story_type ? ` · ${TYPE_LABEL[idea.story_type] ?? idea.story_type}` : ""}{idea.ref ? ` · ${idea.ref}` : ""}</div>
          <div className="text-[16px] font-bold leading-snug">{idea.title}</div>
          {idea.verdict && <div className={`mt-1 inline-flex max-w-full items-start gap-1.5 rounded-lg px-2 py-1 text-[13px] font-semibold ${idea.verdict === "make" ? "bg-emerald-500/15 text-emerald-400" : "bg-vermilion/15 text-vermilion"}`}
            title="Claude's verdict, from how our posted reels did">{idea.verdict === "make" ? "Claude: make it" : "Claude: skip it"}{idea.verdict_why ? <span className="font-normal opacity-90">· {idea.verdict_why}</span> : null}</div>}
          {idea.hook && <div className="mt-0.5 text-[15px] italic text-parchment/55">“{idea.hook}”</div>}
          {idea.why && <p className="mt-1 text-sm leading-relaxed">{idea.why}</p>}
          {idea.prompt?.en && <p className="mt-1 text-sm"><span className="font-semibold text-sky-400">{PROMPT_LABEL[idea.prompt.type] ?? "Prompt"}:</span> “{idea.prompt.en}”</p>}
          {idea.score_parts && <div className="mt-2 flex flex-wrap gap-1.5">{PARTS.filter(([k]) => idea.score_parts?.[k] !== undefined).map(([k, l]) => (
            <span key={k} className="rounded-full bg-black/5 px-2 py-0.5 text-[11px] font-semibold text-ink-soft dark:bg-white/10 dark:text-parchment/70">{l} {idea.score_parts?.[k]}/5</span>))}
            {ENGAGE.filter(([k]) => idea.engage_parts?.[k] !== undefined).map(([k, l]) => (
            <span key={k} className="rounded-full bg-sky-500/10 px-2 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">{l} {idea.engage_parts?.[k]}/5</span>))}</div>}
        </div>
      </div>
      <ResearchBox idea={idea} />
      <Actions idea={idea} />
    </li>
  );
}

const ENGAGE: [keyof EngageScore, string][] = [["debate", "Debate"], ["share", "Share"], ["save", "Save"], ["comment", "Comment"]];
const TYPE_LABEL: Record<string, string> = { myth_buster: "Myth-buster", little_known: "Little-known", festival: "Festival", character: "Character", two_texts: "Two texts", numbers: "Numbers", villain_side: "Villain's side", women: "Women of the texts" };
const PROMPT_LABEL: Record<string, string> = { question: "Ask", comment_word: "Comment a word", debate: "Choose a side", save: "Save", share: "Send to", reply: "Reply reel" };

// the owner's own story: Claude checks it at the next session start (scripts/idea_bank.py inbox → accept / drop)
function Review({ idea }: { idea: Idea }) {
  const ideas = useIdeas();
  if (!idea.review) return null;
  const bank = idea.bank_slug ? ideas.data?.find((i) => i.slug === idea.bank_slug) : undefined;
  if (idea.review === "pending") return <span className="w-full text-xs font-semibold text-amber-500">⏳ Claude checks the text for this at the next session</span>;
  if (idea.review === "accepted") return <span className="w-full text-xs font-semibold text-emerald-500">✓ Added to Claude's picks{bank ? `: ${bank.title} (score ${bank.score}${bank.engage != null ? `, engage ${bank.engage}` : ""})` : ""}{idea.review_note ? ` · ${idea.review_note}` : ""}</span>;
  return <span className="w-full text-xs font-semibold text-vermilion">Claude couldn't make this: {idea.review_note ?? "no reason given"}</span>;
}
