import { Link, useSearchParams } from "react-router-dom";
export function PaymentSuccess() {
  const [params]=useSearchParams();
  return <main className="mx-auto max-w-2xl px-6 py-40 text-center">
    <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#9a773d]">Vitrine+ · Paiement</p>
    <h1 className="mt-4 text-4xl font-black">Merci pour votre paiement.</h1>
    <p className="mt-5 text-sm leading-7 text-black/55">Stripe nous transmet la confirmation de manière sécurisée. Votre commande ou abonnement sera actualisé après vérification serveur. Vous pouvez fermer cette page si le paiement vient d’être effectué.</p>
    {params.get("session_id") && <p className="mt-4 break-all text-xs text-black/35">Référence de session : {params.get("session_id")}</p>}
    <Link to="/" className="mt-8 inline-flex rounded-full bg-black px-6 py-3 text-sm font-bold text-white">Retour à l’accueil</Link>
  </main>;
}
export function PaymentCancel() {
  return <main className="mx-auto max-w-2xl px-6 py-40 text-center">
    <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#9a773d]">Vitrine+ · Paiement</p>
    <h1 className="mt-4 text-4xl font-black">Paiement non finalisé.</h1>
    <p className="mt-5 text-sm leading-7 text-black/55">Aucun paiement n’a été confirmé. Vous pouvez revenir à votre panier ou nous contacter si vous avez rencontré un problème.</p>
    <Link to="/boutique" className="mt-8 inline-flex rounded-full bg-black px-6 py-3 text-sm font-bold text-white">Retour à la boutique</Link>
  </main>;
}
