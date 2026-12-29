export function trackConversion(event: "lead_submit" | "booking_submit" | "purchase_intent") {
  try {
    if (localStorage.getItem("vitrineplus_analytics_consent") !== "accepted") return;
    const visitorId = localStorage.getItem("vitrineplus_visitor_id");
    const sessionId = sessionStorage.getItem("vitrineplus_session_id");
    if (!visitorId || !sessionId) return;
    void fetch("/visitor-track.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitor_id: visitorId, session_id: sessionId, path: window.location.pathname, title: document.title, event }),
      keepalive: true,
    }).catch(() => undefined);
  } catch { /* La mesure ne bloque jamais l'envoi du formulaire. */ }
}
