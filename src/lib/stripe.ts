type CheckoutKind = "shop_order" | "gift_card" | "journal_subscription" | "maintenance_subscription" | "service_payment";
type CheckoutPayload = {
  kind: CheckoutKind;
  reference?: string;
  email?: string;
  plan?: "care" | "growth" | "performance";
  service_type?: "website_deposit" | "website_balance";
  order_reference?: string;
  amount_cents?: number;
  description?: string;
};
export async function startStripeCheckout(payload: CheckoutPayload) {
  const response = await fetch("/stripe-checkout.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    cache: "no-store",
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success || !result.checkout_url) {
    throw new Error(result.message || "Impossible d’ouvrir le paiement sécurisé.");
  }
  window.location.assign(result.checkout_url);
}
