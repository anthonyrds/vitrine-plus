export type ShopCategory = "photo-video" | "ecommerce" | "commerce" | "immersive";
export type ShopProduct = {
  id: string; slug: string; sku: string; name: string; category: ShopCategory;
  short_description: string; description: string; price: number; compare_at_price?: number;
  image_url: string; status: "draft" | "published" | "unavailable" | "archived";
  stock_status: "on_order" | "available" | "unavailable"; supplier: string;
  purchase_cost: number; shipping_cost: number; created_at: string; updated_at: string;
};
export type ShopOrder = {
  id: string; reference: string; created_at: string; status: string; payment_status: string;
  customer: { name: string; email: string; phone: string; company?: string; address?: string; address2?: string; postal_code?: string; city?: string; country?: string };
  delivery: { method: string; address: string; address2?: string; postal_code: string; city: string; country: string; relay?: string };
  items: { product_id: string; name: string; sku: string; unit_price: number; quantity: number }[];
  subtotal: number; shipping: number | null; total: number | null; note?: string; tracking?: string; tracking_url?: string; confirmation_email_sent?: boolean; confirmation_email_message?: string; confirmation_email_at?: string | null; last_customer_email_sent?: boolean | null; last_customer_email_error?: string;
};
export type ShopSettings = {
  store_name: string; contact_email: string; bank_name: string; bank_iban: string;
  bank_bic: string; bank_holder: string; shipping_home_fee: number | null;
  shipping_relay_fee: number | null; shipping_note: string; cgv_version: string;
};
export const categories: { id: ShopCategory; name: string; eyebrow: string; description: string }[] = [
  { id: "photo-video", name: "Photo & Vidéo", eyebrow: "Créer", description: "Équipements et accessoires pour capturer, produire et valoriser vos contenus." },
  { id: "ecommerce", name: "E-commerce", eyebrow: "Vendre en ligne", description: "Solutions pour photographier, présenter et développer vos produits en ligne." },
  { id: "commerce", name: "Commerce", eyebrow: "Équiper", description: "Matériel et outils pour organiser et développer votre activité commerciale." },
  { id: "immersive", name: "Immersive", eyebrow: "Explorer", description: "Technologies immersives et expériences visuelles innovantes." },
];
export const euro = (n: number | null | undefined) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(n ?? 0);
export async function shopApi<T>(payload?: Record<string, unknown>, query = ""): Promise<T> {
  const response = await fetch(`/shop-api.php${query ? `?${query}` : ""}`, {
    method: payload ? "POST" : "GET",
    headers: payload ? { "Content-Type": "application/json" } : undefined,
    credentials: "same-origin",
    cache: "no-store",
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok || !json.success) throw new Error(json.message || "Une erreur est survenue.");
  return json as T;
}
