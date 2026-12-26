import { useState } from "react";
import type { FormEvent } from "react";
import { startStripeCheckout } from "../lib/stripe";
import SEO from "../components/SEO";

export default function JournalSubscribe() {
  const [email,setEmail]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function submit(e:FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try { await startStripeCheckout({kind:"journal_subscription",email}); }
    catch(err) { setError(err instanceof Error?err.message:"Impossible de démarrer l’abonnement."); }
    finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-3xl px-6 pb-28 pt-40">
    <SEO title="Le Journal Vitrine+ — Abonnement" description="Recevez chaque mois le Journal Vitrine+." canonical="/journal"/>
    <p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-[#9a773d]">Vitrine+ · Le média des entrepreneurs</p>
    <h1 className="display mt-4 text-5xl font-black tracking-tight">Le Journal Vitrine+</h1>
    <p className="mt-5 max-w-2xl text-base leading-8 text-black/60">12 pages chaque mois : conseils pratiques, dossiers, visibilité locale et accompagnement pour les artisans, commerçants et indépendants.</p>
    <div className="mt-9 rounded-3xl border border-black/10 p-7 sm:p-9">
      <div className="text-4xl font-black">12,90 €<span className="text-base font-medium text-black/40"> / mois</span></div>
      <p className="mt-2 text-sm text-black/50">Sans engagement. Résiliable à tout moment depuis votre espace client Stripe.</p>
      <form onSubmit={submit} className="mt-7 grid gap-4">
        <label className="grid gap-2 text-sm font-semibold">Votre adresse e-mail
          <input type="email" required value={email} onChange={e=>setEmail(e.target.value)} className="rounded-xl border border-black/15 px-4 py-3 font-normal" placeholder="vous@entreprise.fr"/>
        </label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button disabled={busy} className="rounded-full bg-black px-6 py-4 text-sm font-bold text-white disabled:opacity-50">{busy?"Redirection…":"S’abonner en toute sécurité"}</button>
      </form>
      <p className="mt-4 text-xs leading-5 text-black/40">Le paiement est traité par Stripe. L’abonnement ne sera activé qu’après confirmation du paiement par le serveur.</p>
    </div>
  </main>;
}
