import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { BookOpen, LockKeyhole, ArrowUpRight, CheckCircle2, CalendarDays } from "lucide-react";
import { startStripeCheckout } from "../lib/stripe";
import SEO from "../components/SEO";

type Manifest = {
  success: boolean;
  unlock_at: string;
  issue_1: { title: string; month: string; access: string; pdf_url: string; pages: number };
  issue_2: { title: string; month: string; free_percent: number; unlocked: boolean; subscriber_access: boolean; preview_pdf: string; full_download: string | null; total_pages: number; preview_pages: number };
};

export default function JournalSubscribe() {
  const [email,setEmail]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [manifest,setManifest]=useState<Manifest|null>(null);
  const [loading,setLoading]=useState(true);

  async function loadManifest() {
    try {
      const response=await fetch("/journal-reader.php?action=manifest",{cache:"no-store",credentials:"same-origin"});
      const data=await response.json();
      if(!response.ok||!data.success) throw new Error("Les éditions ne sont pas disponibles pour le moment.");
      setManifest(data);
    } catch (err) {
      setError(err instanceof Error?err.message:"Impossible de charger les éditions.");
    } finally { setLoading(false); }
  }
  useEffect(()=>{void loadManifest();const timer=window.setInterval(()=>void loadManifest(),30000);return()=>window.clearInterval(timer);},[]);

  async function submit(e:FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try { await startStripeCheckout({kind:"journal_subscription",email}); }
    catch(err) { setError(err instanceof Error?err.message:"Impossible de démarrer l’abonnement."); }
    finally { setBusy(false); }
  }

  return <main className="mx-auto max-w-6xl px-6 pb-28 pt-36">
    <SEO title="Le Journal Vitrine+ — Les éditions" description="Découvrez les éditions du Journal Vitrine+ : 36 pages chaque mois, avec 25 % de lecture gratuite et le reste réservé aux abonnés." canonical="/journal"/>
    <section className="overflow-hidden rounded-[2rem] bg-[#090909] px-7 py-12 text-white sm:px-12 sm:py-16">
      <p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-[#d8b873]">Vitrine+ · Le média des entrepreneurs</p>
      <h1 className="display mt-4 max-w-3xl text-5xl font-black tracking-tight sm:text-6xl">Le Journal Vitrine+</h1>
      <p className="mt-5 max-w-2xl text-base leading-8 text-white/65">36 pages chaque mois pour prendre du recul, développer votre activité et faire grandir votre entreprise.</p>
      <div className="mt-7 flex flex-wrap gap-2 text-xs font-bold">
        {["Dossiers & décryptages","Conseil du fondateur","Visibilité & développement"].map(x=><span key={x} className="rounded-full border border-white/15 px-4 py-2">{x}</span>)}
      </div>
    </section>

    <div className="mt-12 flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-[#9a773d]">Les éditions</p><h2 className="display mt-2 text-3xl font-black">Retrouvez tous les journaux.</h2><p className="mt-2 text-sm text-black/50">Les numéros publiés sont accessibles depuis cette rubrique.</p></div>
      {manifest&&<span className="text-xs text-black/40">Mise à jour automatique</span>}
    </div>

    {loading?<p className="py-12 text-sm text-black/45">Chargement des éditions…</p>:manifest&&<div className="mt-7 grid gap-6 lg:grid-cols-2">
      <article className="overflow-hidden rounded-[1.7rem] border border-black/10 bg-white shadow-sm">
        <div className="flex min-h-52 flex-col justify-between bg-[#151515] p-7 text-white">
          <div className="flex items-center justify-between"><span className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#d8b873]">Numéro 01 · Gratuit</span><CheckCircle2 className="text-[#d8b873]"/></div>
          <div><p className="text-xs text-white/45">Janvier 2027</p><h3 className="mt-2 text-3xl font-black">Le Journal Vitrine+</h3><p className="mt-2 text-sm text-white/55">36 pages · Édition intégrale</p></div>
        </div>
        <div className="p-7"><p className="text-sm leading-7 text-black/60">Le premier numéro est entièrement gratuit. Découvrez l'édition complète et ses 36 pages.</p><div className="mt-5 flex flex-wrap gap-3"><a href={manifest.issue_1.pdf_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full !bg-[#090909] !text-white px-5 py-3 text-sm font-extrabold shadow-md ring-1 ring-[#c8a45d]/50 hover:!bg-[#c8a45d] hover:!text-[#090909]" style={{ color: "#ffffff", backgroundColor: "#090909" }}>Lire le journal <BookOpen size={16}/></a><span className="inline-flex items-center gap-2 rounded-full bg-[#f7f5ef] px-4 py-3 text-xs font-bold text-[#8d6e36]">Accès libre</span></div></div>
      </article>

      <article className="overflow-hidden rounded-[1.7rem] border border-black/10 bg-white shadow-sm">
        <div className="flex min-h-52 flex-col justify-between bg-[#d7c49c] p-7 text-[#17130d]">
          <div className="flex items-center justify-between"><span className="text-[10px] font-extrabold uppercase tracking-[.2em]">Numéro 02 · Premium</span>{manifest.issue_2.unlocked?<BookOpen/>:<LockKeyhole/>}</div>
          <div><p className="text-xs text-black/55">Février 2027</p><h3 className="mt-2 text-3xl font-black">Le Journal Vitrine+</h3><p className="mt-2 text-sm text-black/60">36 pages · 25 % gratuits · 75 % abonnés</p></div>
        </div>
        <div className="p-7">
          {!manifest.issue_2.unlocked?<><p className="text-sm leading-7 text-black/60">Cette édition est verrouillée jusqu'au 31 janvier 2027 à 23 h 59 (heure de Paris). Elle se déverrouillera automatiquement à cette date.</p><div className="mt-5 flex items-center gap-2 rounded-xl bg-[#f7f5ef] p-4 text-sm font-bold text-[#80632f]"><LockKeyhole size={17}/> Ouverture le 31/01/2027 à 23 h 59</div></>
          :<><p className="text-sm leading-7 text-black/60">Lisez gratuitement les 9 premières pages (25 %). Les 27 pages restantes sont réservées aux abonnés du Journal Vitrine+.</p><div className="mt-5 flex flex-wrap gap-3"><a href={manifest.issue_2.preview_pdf} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-black/15 px-5 py-3 text-sm font-bold text-black">Lire les 25 % gratuits <BookOpen size={16}/></a>{manifest.issue_2.subscriber_access&&manifest.issue_2.full_download?<a href={manifest.issue_2.full_download} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full bg-[#090909] px-5 py-3 text-sm font-bold text-white">Lire les 36 pages <ArrowUpRight size={16}/></a>:<a href="#abonnement" className="inline-flex items-center gap-2 rounded-full bg-[#090909] px-5 py-3 text-sm font-bold text-white">S'abonner pour lire la suite <LockKeyhole size={16}/></a>}</div></>}
        </div>
      </article>
    </div>}

    <section id="abonnement" className="mt-14 grid gap-8 rounded-[1.8rem] border border-black/10 bg-[#faf9f6] p-7 sm:p-10 md:grid-cols-[1fr_.9fr]">
      <div><p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-[#9a773d]">Accès abonné</p><h2 className="display mt-3 text-3xl font-black">L'intégralité du Journal, chaque mois.</h2><div className="mt-5 text-4xl font-black">12,90 €<span className="text-base font-medium text-black/40"> / mois</span></div><p className="mt-3 text-sm leading-7 text-black/55">Sans engagement, résiliable à tout moment. Votre abonnement donne accès aux éditions intégrales et aux archives du Journal tant qu'il est actif.</p></div>
      <form onSubmit={submit} className="grid content-center gap-4 rounded-2xl bg-white p-6">
        <label className="grid gap-2 text-sm font-semibold">Votre adresse e-mail<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} className="rounded-xl border border-black/15 px-4 py-3 font-normal" placeholder="vous@entreprise.fr"/></label>
        {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
        <button disabled={busy} className="rounded-full bg-[#090909] px-5 py-4 text-sm font-extrabold text-white transition hover:bg-[#c8a45d] hover:text-black disabled:opacity-50">{busy?"Redirection vers Stripe…":"S'abonner au Journal Vitrine+"}</button>
        <p className="text-center text-[10px] text-black/40">Paiement sécurisé · 12,90 €/mois · Sans engagement</p>
      </form>
    </section>
  </main>;
}
