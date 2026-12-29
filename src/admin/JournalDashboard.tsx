import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowDownRight, ArrowUpRight, BookOpen, CalendarDays, CheckCircle2,
  CircleAlert, CreditCard, Download, Mail, Newspaper, RefreshCw,
  TrendingUp, Users, Wallet, Plus, FileText, Eye, Pencil, UploadCloud,
} from "lucide-react";

type JournalIssue = { id: string; title: string; issue_date: string; summary: string; pdf_url: string; status: "draft" | "published"; access: "free" | "subscribers"; updated_at?: string };

type JournalStats = {
  configured: boolean;
  currency: string;
  price: number;
  active_subscribers: number;
  free_readers: number;
  new_subscribers_month: number;
  cancelled_month: number;
  mrr: number;
  revenue_month: number;
  revenue_year: number;
  revenue_lifetime: number;
  stripe_fees_month: number;
  net_revenue_month: number;
  failed_payments: number;
  issues_count: number;
  latest_payments: Array<{ date: string; email: string; amount: number; status: string }>;
  monthly_revenue: Array<{ label: string; amount: number }>;
};

const emptyStats: JournalStats = {
  configured: false, currency: "EUR", price: 12.9, active_subscribers: 0,
  free_readers: 0, new_subscribers_month: 0, cancelled_month: 0, mrr: 0,
  revenue_month: 0, revenue_year: 0, revenue_lifetime: 0, stripe_fees_month: 0,
  net_revenue_month: 0, failed_payments: 0, issues_count: 0,
  latest_payments: [], monthly_revenue: [],
};

const euro = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(n || 0);
const number = (n: number) => new Intl.NumberFormat("fr-FR").format(n || 0);

export default function JournalDashboard() {
  const [stats, setStats] = useState<JournalStats>(emptyStats);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [issues, setIssues] = useState<JournalIssue[]>([]);
  const [issueBusy, setIssueBusy] = useState(false);
  const [issueError, setIssueError] = useState("");
  const [editing, setEditing] = useState<JournalIssue | null>(null);
  const [issueForm, setIssueForm] = useState({ title: "", issue_date: "2026-12", summary: "", pdf_url: "", status: "draft" as "draft" | "published", access: "free" as "free" | "subscribers" });

  async function refresh() {
    setLoading(true); setError("");
    try {
      const response = await fetch(`/journal-api.php?action=dashboard&ts=${Date.now()}`, { credentials: "same-origin", cache: "no-store" });
      if (response.status === 401) throw new Error("Session administrateur expirée. Rechargez votre administration.");
      const json = await response.json();
      if (!response.ok || !json.success) throw new Error(json.message || "Impossible de charger le tableau de bord du Journal.");
      setStats({ ...emptyStats, ...json.data }); setLastUpdated(new Date());
    } catch (e) { setError(e instanceof Error ? e.message : "Erreur de chargement."); }
    finally { setLoading(false); }
  }
  async function loadIssues() {
    try {
      const r = await fetch(`/journal-issues-api.php?action=list&ts=${Date.now()}`, { credentials: "same-origin", cache: "no-store" });
      const j = await r.json(); if (!r.ok || !j.success) throw new Error(j.message || "Chargement des éditions impossible.");
      setIssues(j.issues || []);
    } catch (e) { setIssueError(e instanceof Error ? e.message : "Erreur de chargement des éditions."); }
  }
  useEffect(() => { refresh(); loadIssues(); }, []);

  function startNewIssue() {
    setEditing(null); setIssueForm({ title: "", issue_date: new Date().toISOString().slice(0,7), summary: "", pdf_url: "", status: "draft", access: "subscribers" }); setIssueError("");
  }
  function editIssue(issue: JournalIssue) {
    setEditing(issue); setIssueForm({ title: issue.title, issue_date: issue.issue_date, summary: issue.summary || "", pdf_url: issue.pdf_url || "", status: issue.status, access: issue.access }); setIssueError("");
  }
  async function uploadPdf(file?: File) {
    if (!file) return;
    setIssueBusy(true); setIssueError("");
    try { const body = new FormData(); body.append("pdf", file); const r = await fetch("/journal-issues-api.php?action=upload", { method: "POST", body, credentials: "same-origin" }); const j = await r.json(); if (!r.ok || !j.success) throw new Error(j.message || "Envoi du PDF impossible."); setIssueForm(f => ({ ...f, pdf_url: j.pdf_url })); }
    catch(e) { setIssueError(e instanceof Error ? e.message : "Erreur d'envoi."); }
    finally { setIssueBusy(false); }
  }
  async function saveIssue(e: FormEvent) {
    e.preventDefault(); setIssueBusy(true); setIssueError("");
    try { const r = await fetch("/journal-issues-api.php?action=save", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ ...issueForm, id: editing?.id || "" }) }); const j = await r.json(); if (!r.ok || !j.success) throw new Error(j.message || "Enregistrement impossible."); setIssues(j.issues || []); setEditing(null); startNewIssue(); }
    catch(e) { setIssueError(e instanceof Error ? e.message : "Erreur d'enregistrement."); }
    finally { setIssueBusy(false); }
  }

  const maxRevenue = useMemo(() => Math.max(1, ...stats.monthly_revenue.map(x => x.amount)), [stats.monthly_revenue]);
  const cards = [
    { label: "Abonnés payants actifs", value: number(stats.active_subscribers), detail: `${number(stats.free_readers)} lecteurs gratuits`, icon: Users },
    { label: "Revenu mensuel récurrent", value: euro(stats.mrr), detail: `Tarif actuel : ${euro(stats.price)} / mois`, icon: TrendingUp },
    { label: "Chiffre d'affaires ce mois", value: euro(stats.revenue_month), detail: `Net estimé : ${euro(stats.net_revenue_month)}`, icon: Wallet },
    { label: "Chiffre d'affaires annuel", value: euro(stats.revenue_year), detail: `Cumul historique : ${euro(stats.revenue_lifetime)}`, icon: CreditCard },
  ];

  return <div className="grid gap-7">
    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
      <div>
        <div className="text-[10px] font-bold uppercase tracking-[0.28em] !text-[#c8a45d]">Média de marque · Vitrine+</div>
        <h1 className="mt-2 text-4xl font-black tracking-[-0.05em] !text-[#080808]">Le Journal Vitrine+</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 !text-black/45">Pilotez vos abonnements, vos revenus, vos éditions et la performance de votre média.</p>
      </div>
      <button onClick={refresh} className="inline-flex items-center justify-center gap-2 rounded-full !bg-[#080808] px-5 py-3 text-sm font-bold !text-white"><RefreshCw size={15} className={loading ? "animate-spin" : ""}/> Actualiser</button>
    </div>

    {!stats.configured && <div className="flex gap-3 rounded-2xl border border-[#c8a45d]/35 !bg-[#c8a45d]/10 p-4">
      <CircleAlert className="mt-0.5 shrink-0 !text-[#9b7635]" size={19}/>
      <div><div className="text-sm font-extrabold !text-[#080808]">Mode préparation — Stripe n'est pas encore connecté</div><p className="mt-1 text-xs leading-5 !text-black/60">Les indicateurs affichent actuellement zéro : aucun chiffre fictif n'est utilisé. Les revenus et abonnés seront alimentés après la configuration de Stripe et de ses notifications sécurisées.</p></div>
    </div>}
    {error && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(({ label, value, detail, icon: Icon }) => <div key={label} className="rounded-[26px] border border-black/10 !bg-white p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3"><div className="text-[10px] font-bold uppercase tracking-[0.13em] !text-black/40">{label}</div><Icon size={19} className="shrink-0 !text-[#c8a45d]"/></div>
        <div className="mt-6 text-3xl font-black tracking-[-0.05em] !text-[#080808]">{loading ? "…" : value}</div>
        <div className="mt-2 text-xs !text-black/40">{detail}</div>
      </div>)}
    </div>

    <div className="grid gap-5 xl:grid-cols-[1.55fr_.85fr]">
      <section className="rounded-[26px] border border-black/[0.07] !bg-white p-5 shadow-[0_12px_36px_rgba(15,15,15,.035)] sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="text-[10px] font-bold uppercase tracking-[0.2em] !text-[#c8a45d]">Performance financière</div><h2 className="mt-2 text-xl font-black !text-[#080808]">Évolution du chiffre d'affaires</h2></div><span className="rounded-full !bg-[#f5f5f3] px-3 py-1.5 text-xs font-bold !text-black/50">12 derniers mois</span></div>
        <div className="mt-8 flex h-52 items-end gap-2 border-b border-black/10 pb-2 sm:gap-3">
          {(stats.monthly_revenue.length ? stats.monthly_revenue : Array.from({ length: 12 }, (_, i) => ({ label: ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"][i], amount: 0 }))).map((m, i) => <div key={`${m.label}-${i}`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"><div title={euro(m.amount)} className="w-full max-w-[42px] rounded-t-lg bg-[#c8a45d] transition-all" style={{ height: `${m.amount > 0 ? Math.max(4, m.amount / maxRevenue * 100) : 2}%`, opacity: m.amount > 0 ? 1 : .18 }}/><span className="text-[9px] font-semibold !text-black/35 sm:text-[10px]">{m.label}</span></div>)}
        </div>
        <p className="mt-3 text-[11px] !text-black/35">Les montants seront calculés à partir des paiements Stripe réellement encaissés, hors remboursements selon le rapport détaillé.</p>
      </section>
      <section className="rounded-[28px] !bg-[#080808] p-5 !text-white sm:p-7">
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] !text-[#c8a45d]">Indicateurs abonnements</div><h2 className="mt-2 text-xl font-black">Mouvement du mois</h2>
        <div className="mt-7 grid grid-cols-2 gap-3">
          <DarkMetric icon={ArrowUpRight} label="Nouveaux abonnés" value={number(stats.new_subscribers_month)} positive/>
          <DarkMetric icon={ArrowDownRight} label="Résiliations" value={number(stats.cancelled_month)}/>
          <DarkMetric icon={Mail} label="Paiements échoués" value={number(stats.failed_payments)}/>
          <DarkMetric icon={BookOpen} label="Numéros publiés" value={number(stats.issues_count)}/>
        </div>
        <div className="mt-6 border-t border-white/10 pt-5"><div className="flex justify-between text-xs !text-white/45"><span>Frais de paiement estimés</span><strong className="!text-white">{euro(stats.stripe_fees_month)}</strong></div><div className="mt-3 flex justify-between text-xs !text-white/45"><span>Revenu net estimé</span><strong className="!text-[#d9bd7a]">{euro(stats.net_revenue_month)}</strong></div></div>
      </section>
    </div>

    <div className="grid gap-5 xl:grid-cols-2">
      <section className="rounded-[26px] border border-black/[0.07] !bg-white p-5 shadow-[0_12px_36px_rgba(15,15,15,.035)] sm:p-7">
        <div className="flex items-center justify-between gap-3"><div><div className="text-[10px] font-bold uppercase tracking-[0.2em] !text-[#c8a45d]">Transactions</div><h2 className="mt-2 text-xl font-black !text-[#080808]">Derniers paiements</h2></div><CreditCard className="!text-[#c8a45d]"/></div>
        {stats.latest_payments.length ? <div className="mt-5 divide-y divide-black/5">{stats.latest_payments.slice(0, 6).map((p, i) => <div key={i} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><div className="truncate text-sm font-bold !text-[#080808]">{p.email || "Lecteur"}</div><div className="mt-1 text-xs !text-black/40">{p.date}</div></div><div className="text-right"><div className="text-sm font-black !text-[#080808]">{euro(p.amount)}</div><div className="text-[10px] font-bold uppercase !text-emerald-700">{p.status}</div></div></div>)}</div> : <EmptyState icon={CreditCard} text="Aucun paiement enregistré pour le moment."/>}
      </section>
      <section className="rounded-[26px] border border-black/[0.07] !bg-white p-5 shadow-[0_12px_36px_rgba(15,15,15,.035)] sm:p-7">
        <div className="flex items-center justify-between"><div><div className="text-[10px] font-bold uppercase tracking-[0.2em] !text-[#c8a45d]">Éditorial</div><h2 className="mt-2 text-xl font-black !text-[#080808]">Production du Journal</h2></div><Newspaper className="!text-[#c8a45d]"/></div>
        <div className="mt-5 grid grid-cols-2 gap-3"><MiniStat label="Éditions créées" value={number(stats.issues_count)}/><MiniStat label="Abonnés gratuits" value={number(stats.free_readers)}/></div>
        <div className="mt-5 rounded-2xl !bg-[#f5f5f3] p-4"><div className="flex items-center gap-2 text-sm font-bold !text-[#080808]"><CheckCircle2 size={16} className="!text-[#b18a45]"/> Prochaine étape</div><p className="mt-2 text-xs leading-5 !text-black/50">Créer le premier numéro dans le studio éditorial, puis connecter Stripe pour suivre les ventes et les renouvellements automatiquement.</p></div>
        <div className="mt-4 flex items-center gap-2 text-xs !text-black/35"><CalendarDays size={14}/> {lastUpdated ? `Données actualisées à ${lastUpdated.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}` : "En attente des données"}</div>
      </section>
    </div>
    <section className="rounded-[26px] border border-black/[0.07] !bg-white p-5 shadow-[0_12px_36px_rgba(15,15,15,.035)] sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><div className="text-[10px] font-bold uppercase tracking-[0.2em] !text-[#c8a45d]">Studio éditorial</div><h2 className="mt-2 text-xl font-black !text-[#080808]">Gestion des éditions</h2><p className="mt-1 text-xs !text-black/45">Importez un PDF, préparez un numéro et contrôlez sa publication.</p></div><button onClick={startNewIssue} className="inline-flex items-center gap-2 rounded-full !bg-[#080808] px-4 py-2.5 text-xs font-bold !text-white"><Plus size={15}/> Nouvelle édition</button></div>
      {issueError && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{issueError}</p>}
      <form onSubmit={saveIssue} className="mt-5 grid gap-3 rounded-2xl !bg-[#f7f6f2] p-4 sm:grid-cols-2">
        <label className="grid gap-1 text-xs font-bold !text-black/65">Titre de l'édition<input required value={issueForm.title} onChange={e=>setIssueForm(f=>({...f,title:e.target.value}))} className="rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm font-normal !text-black" placeholder="Ex. Les fondamentaux de la visibilité locale"/></label>
        <label className="grid gap-1 text-xs font-bold !text-black/65">Mois de publication<input required type="month" value={issueForm.issue_date} onChange={e=>setIssueForm(f=>({...f,issue_date:e.target.value}))} className="rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm font-normal !text-black"/></label>
        <label className="grid gap-1 text-xs font-bold !text-black/65 sm:col-span-2">Résumé<textarea rows={2} value={issueForm.summary} onChange={e=>setIssueForm(f=>({...f,summary:e.target.value}))} className="rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm font-normal !text-black" placeholder="Présentation du numéro…"/></label>
        <div className="grid gap-2 sm:col-span-2"><label className="text-xs font-bold !text-black/65">Fichier PDF (20 Mo maximum)</label><div className="flex flex-wrap items-center gap-3"><label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-2.5 text-xs font-bold !text-black"><UploadCloud size={15}/> {issueBusy ? "Envoi…" : "Importer un PDF"}<input type="file" accept="application/pdf,.pdf" className="hidden" disabled={issueBusy} onChange={e=>uploadPdf(e.target.files?.[0])}/></label><span className="text-xs !text-black/40">{issueForm.pdf_url || "Aucun PDF importé"}</span></div></div>
        <label className="grid gap-1 text-xs font-bold !text-black/65">Publication<select value={issueForm.status} onChange={e=>setIssueForm(f=>({...f,status:e.target.value as "draft"|"published"}))} className="rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm font-normal !text-black"><option value="draft">Brouillon</option><option value="published">Publié</option></select></label>
        <label className="grid gap-1 text-xs font-bold !text-black/65">Accès<select value={issueForm.access} onChange={e=>setIssueForm(f=>({...f,access:e.target.value as "free"|"subscribers"}))} className="rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm font-normal !text-black"><option value="free">Gratuit / public</option><option value="subscribers">Réservé aux abonnés</option></select></label>
        <div className="flex flex-wrap gap-2 sm:col-span-2"><button disabled={issueBusy} className="rounded-full !bg-[#080808] px-5 py-3 text-xs font-bold !text-white disabled:opacity-50">{issueBusy ? "Enregistrement…" : editing ? "Enregistrer les modifications" : "Enregistrer l'édition"}</button>{editing && <button type="button" onClick={startNewIssue} className="rounded-full border border-black/10 bg-white px-5 py-3 text-xs font-bold !text-black">Annuler</button>}</div>
      </form>
      <div className="mt-5 divide-y divide-black/5">{issues.length ? issues.map(issue=><div key={issue.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><FileText size={16} className="!text-[#b18a45]"/><b className="text-sm !text-[#080808]">{issue.title}</b><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${issue.status === "published" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{issue.status === "published" ? "Publié" : "Brouillon"}</span><span className="rounded-full bg-black/5 px-2 py-1 text-[10px] font-bold !text-black/50">{issue.access === "free" ? "Gratuit" : "Abonnés"}</span></div><p className="mt-1 text-xs !text-black/40">{issue.issue_date} · {issue.pdf_url ? "PDF associé" : "PDF manquant"}</p></div><div className="flex items-center gap-2">{issue.pdf_url && <a href={issue.pdf_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full border border-black/10 px-3 py-2 text-xs font-bold !text-black"><Eye size={14}/> PDF</a>}<button onClick={()=>editIssue(issue)} className="inline-flex items-center gap-1 rounded-full border border-black/10 px-3 py-2 text-xs font-bold !text-black"><Pencil size={14}/> Modifier</button></div></div>) : <p className="py-8 text-center text-sm !text-black/40">Aucune édition enregistrée pour le moment.</p>}</div>
    </section>

    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/10 !bg-white px-5 py-4"><div className="text-xs !text-black/45">Tarif public prévu : <strong className="!text-[#080808]">12,90 € / mois</strong> · Sans engagement</div><div className="flex items-center gap-2 text-xs font-semibold !text-black/40"><Download size={14}/> Export des rapports : disponible après connexion des données</div></div>
  </div>;
}

function DarkMetric({ icon: Icon, label, value, positive = false }: { icon: typeof Users; label: string; value: string; positive?: boolean }) {
  return <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-4"><Icon size={16} className={positive ? "!text-[#d9bd7a]" : "!text-white/45"}/><div className="mt-3 text-2xl font-black">{value}</div><div className="mt-1 text-[10px] !text-white/40">{label}</div></div>;
}
function MiniStat({ label, value }: { label: string; value: string }) { return <div className="rounded-2xl !bg-[#f5f5f3] p-4"><div className="text-[10px] font-bold uppercase tracking-wide !text-black/40">{label}</div><div className="mt-2 text-2xl font-black !text-[#080808]">{value}</div></div>; }
function EmptyState({ icon: Icon, text }: { icon: typeof Users; text: string }) { return <div className="mt-5 flex min-h-32 flex-col items-center justify-center gap-2 rounded-2xl !bg-[#f5f5f3] text-center"><Icon size={22} className="!text-black/20"/><p className="text-xs !text-black/40">{text}</p></div>; }
