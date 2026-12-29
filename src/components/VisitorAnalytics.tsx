import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

type Consent = "accepted" | "rejected" | null;
const CONSENT_KEY = "vitrineplus_analytics_consent";
const VISITOR_KEY = "vitrineplus_visitor_id";
const SESSION_KEY = "vitrineplus_session_id";

function getId(key: string) {
  const storage = key === SESSION_KEY ? sessionStorage : localStorage;
  let value = storage.getItem(key);
  if (!value) {
    value = typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    storage.setItem(key, value);
  }
  return value;
}

export default function VisitorAnalytics() {
  const location = useLocation();
  const [consent, setConsent] = useState<Consent>(() => {
    try { return localStorage.getItem(CONSENT_KEY) as Consent; } catch { return null; }
  });

  useEffect(() => {
    if (consent !== "accepted") return;
    try {
      const payload = {
        visitor_id: getId(VISITOR_KEY),
        session_id: getId(SESSION_KEY),
        path: `${location.pathname}${location.search}`.slice(0, 500),
        title: document.title.slice(0, 180),
        referrer: document.referrer ? new URL(document.referrer).origin : "direct",
        source: new URLSearchParams(location.search).get("utm_source") || "",
        medium: new URLSearchParams(location.search).get("utm_medium") || "",
        campaign: new URLSearchParams(location.search).get("utm_campaign") || "",
      };
      void fetch("/visitor-track.php", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload), keepalive: true,
      }).catch(() => undefined);
    } catch { /* Le suivi ne doit jamais bloquer la navigation. */ }
  }, [consent, location.pathname, location.search]);

  function choose(value: Exclude<Consent, null>) {
    try { localStorage.setItem(CONSENT_KEY, value); } catch { /* stockage indisponible */ }
    setConsent(value);
  }

  if (consent !== null) return (
    <button type="button" onClick={() => { try { localStorage.removeItem(CONSENT_KEY); } catch { /* stockage indisponible */ } setConsent(null); }} className="fixed bottom-3 right-3 z-[90] rounded-full border border-black/10 bg-white/95 px-3 py-2 text-[10px] font-semibold text-black/55 shadow-lg">
      Confidentialité
    </button>
  );
  return (
    <aside className="fixed inset-x-3 bottom-3 z-[100] mx-auto max-w-3xl rounded-2xl border border-black/10 bg-white p-4 shadow-2xl sm:inset-x-6 sm:bottom-6 sm:p-5" aria-label="Choix de confidentialité">
      <p className="text-sm font-bold text-[#080808]">Mesure d’audience Vitrine+</p>
      <p className="mt-1 text-xs leading-5 text-black/55">Avec votre accord, nous mesurons les pages consultées et les sources de visite afin d’améliorer le site. Aucun suivi d’audience n’est activé avant votre choix. Vous pouvez refuser.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => choose("accepted")} className="rounded-full bg-[#080808] px-4 py-2 text-xs font-bold text-white">Accepter</button>
        <button onClick={() => choose("rejected")} className="rounded-full border border-black/15 px-4 py-2 text-xs font-bold text-[#080808]">Refuser</button>
      </div>
    </aside>
  );
}
