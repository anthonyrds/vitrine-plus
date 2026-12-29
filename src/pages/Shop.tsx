import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, ArrowLeft, ShoppingBag, ShieldCheck, Truck, PackageCheck, Gift, Plus, Minus, Trash2, CheckCircle2 } from "lucide-react";
import { categories, euro, shopApi, type ShopProduct, type ShopSettings } from "../lib/shop";
import { startStripeCheckout } from "../lib/stripe";

type CartLine = { product: ShopProduct; quantity: number };
const CART_KEY = "vitrineplus_shop_cart_v1";
function readCart(): CartLine[] {
  try { return JSON.parse(localStorage.getItem(CART_KEY) || "[]"); } catch { return []; }
}
function saveCart(cart: CartLine[]) { localStorage.setItem(CART_KEY, JSON.stringify(cart)); }

function useStoreData() {
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [settings, setSettings] = useState<ShopSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    shopApi<{ products: ShopProduct[]; settings: ShopSettings }>(undefined, "action=public")
      .then((d) => { setProducts(d.products || []); setSettings(d.settings); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  return { products, settings, loading, error };
}
function ProductCard({ product, add }: { product: ShopProduct; add: (p: ShopProduct) => void }) {
  const category = categories.find((item) => item.id === product.category)?.name ?? "Sélection Vitrine+";
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[1.8rem] border border-black/[0.07] bg-white transition duration-500 hover:-translate-y-1 hover:border-black/[0.12] hover:shadow-[0_24px_70px_rgba(0,0,0,.09)]">
      <Link to={`/boutique/${encodeURIComponent(product.slug)}`} className="relative block aspect-[5/4] overflow-hidden bg-[#f5f5f3]">
        {product.image_url ? (
          <img src={product.image_url} alt={product.name} loading="lazy" className="h-full w-full object-contain p-7 transition duration-700 ease-out group-hover:scale-[1.045] sm:p-9" />
        ) : (
          <div className="flex h-full items-center justify-center text-black/15"><ShoppingBag size={54} strokeWidth={1.1} /></div>
        )}
        <span className="absolute left-5 top-5 rounded-full border border-white/70 bg-white/85 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[.18em] text-black/55 shadow-sm backdrop-blur">{category}</span>
        <span className="absolute bottom-5 right-5 grid h-10 w-10 translate-y-2 place-items-center rounded-full bg-white text-black opacity-0 shadow-lg transition duration-300 group-hover:translate-y-0 group-hover:opacity-100"><ArrowRight size={17} /></span>
      </Link>
      <div className="flex flex-1 flex-col px-6 pb-6 pt-5 sm:px-7 sm:pb-7">
        <Link to={`/boutique/${encodeURIComponent(product.slug)}`} className="text-[19px] font-semibold leading-tight tracking-[-.035em] text-[#111] transition hover:text-[#9a773d]">{product.name}</Link>
        <p className="mt-3 line-clamp-2 min-h-[3rem] text-[13px] leading-6 text-black/50">{product.short_description || "Découvrez ce produit sélectionné par Vitrine+."}</p>
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-black/[0.07] pt-5">
          <div><span className="block text-[9px] font-bold uppercase tracking-[.16em] text-black/35">Prix affiché</span><span className="mt-1 block text-xl font-semibold tracking-[-.04em] text-[#111]">{euro(product.price)}</span></div>
          <button onClick={() => add(product)} disabled={product.stock_status === "unavailable"} className="inline-flex items-center gap-2 rounded-full bg-[#080808] px-5 py-3 text-[11px] font-bold text-white transition hover:bg-[#c8a45d] hover:text-black disabled:cursor-not-allowed disabled:opacity-40">{product.stock_status === "unavailable" ? "Indisponible" : "Ajouter au panier"}<ArrowRight size={13}/></button>
        </div>
      </div>
    </article>
  );
}

function AddedToCartNotice({product,onClose}:{product:ShopProduct;onClose:()=>void}) {
  return <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4" role="dialog" aria-modal="true" aria-label="Article ajouté au panier">
    <div className="w-full max-w-md rounded-[1.7rem] bg-white p-7 shadow-2xl">
      <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-full bg-[#f7f3e9] text-[#92713a]"><CheckCircle2 size={22}/></span><div><h2 className="text-xl font-black">Article ajouté au panier</h2><p className="mt-1 text-sm text-black/50">{product.name}</p></div></div>
      <div className="mt-6 grid gap-2 sm:grid-cols-2"><Link to="/panier" onClick={onClose} className="rounded-full bg-[#090909] px-5 py-3 text-center text-sm font-bold text-white">Accéder au panier</Link><button type="button" onClick={onClose} className="rounded-full border border-black/15 px-5 py-3 text-sm font-bold text-black">Continuer mes achats</button></div>
    </div>
  </div>;
}

export function ShopHome() {
  const { products, loading, error } = useStoreData();
  const [cart,setCart] = useState<CartLine[]>(readCart);
  const [addedProduct,setAddedProduct] = useState<ShopProduct|null>(null);
  const add=(p:ShopProduct)=>{ const next=[...cart]; const found=next.find(x=>x.product.id===p.id); if(found) found.quantity++; else next.push({product:p,quantity:1}); setCart(next); saveCart(next); setAddedProduct(p); };
  const visible=products.filter(p=>p.status==="published");
  return <div className="bg-white pt-28">
    <section className="mx-auto max-w-7xl px-6 pb-14 pt-8 lg:px-8">
      <div className="grid gap-10 rounded-[2rem] bg-[#090909] px-7 py-12 text-white sm:px-12 lg:grid-cols-[1.2fr_.8fr] lg:items-end">
        <div><p className="text-[10px] font-extrabold uppercase tracking-[.28em] text-[#d8b873]">La boutique Vitrine+</p><h1 className="display mt-5 max-w-3xl text-4xl font-black leading-[1.02] sm:text-6xl">Les bons outils pour aller <span className="text-[#d8b873]">plus loin.</span></h1><p className="mt-5 max-w-xl text-sm leading-7 text-white/60">Une sélection d’équipements et de solutions pour créer, vendre, équiper votre commerce et imaginer de nouvelles expériences.</p><a href="#univers" className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#c8a45d] px-6 py-3 text-sm font-extrabold text-black">Explorer la boutique <ArrowRight size={16}/></a></div>
        <div className="grid grid-cols-2 gap-3 text-xs text-white/70"><div className="rounded-2xl border border-white/10 p-4"><PackageCheck className="mb-3 text-[#d8b873]"/><b className="block text-white">Sélection à la commande</b><span className="mt-1 block">Pas de stock permanent</span></div><div className="rounded-2xl border border-white/10 p-4"><Truck className="mb-3 text-[#d8b873]"/><b className="block text-white">Livraison en France</b><span className="mt-1 block">Domicile ou point relais</span></div></div>
      </div>
      <div id="univers" className="pt-20"><div className="flex items-end justify-between gap-4"><div><p className="text-[10px] font-extrabold uppercase tracking-[.25em] text-[#9a773d]">Nos univers</p><h2 className="display mt-3 text-3xl font-black sm:text-4xl">Explorez par besoin.</h2></div><Link to="/bons-cadeaux" className="hidden items-center gap-2 text-sm font-bold sm:flex">Bons cadeaux <Gift size={16}/></Link></div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{categories.map((c,i)=><Link key={c.id} to={`/boutique/categorie/${c.id}`} className="group rounded-[1.5rem] border border-black/10 p-6 transition hover:border-[#c8a45d] hover:bg-[#faf9f6]"><span className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#9a773d]">{c.eyebrow} · 0{i+1}</span><h3 className="mt-8 text-xl font-black">{c.name}</h3><p className="mt-2 min-h-16 text-sm leading-6 text-black/50">{c.description}</p><span className="mt-5 inline-flex items-center gap-2 text-xs font-bold">Découvrir <ArrowRight size={14}/></span></Link>)}</div>
      </div>
      <div className="mt-20"><div className="flex items-end justify-between"><div><p className="text-[10px] font-extrabold uppercase tracking-[.25em] text-[#9a773d]">Catalogue</p><h2 className="display mt-3 text-3xl font-black">La sélection Vitrine+</h2></div><Link to="/panier" className="inline-flex items-center gap-2 rounded-full border border-black/10 px-4 py-2 text-sm font-bold"><ShoppingBag size={16}/> Panier ({cart.reduce((n,x)=>n+x.quantity,0)})</Link></div>
        {error && <p className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
        {loading ? <p className="py-12 text-sm text-black/45">Chargement du catalogue…</p> : visible.length ? <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{visible.map(p=><ProductCard key={p.id} product={p} add={add}/>)}</div> : <div className="mt-8 rounded-[1.5rem] border border-dashed border-black/15 bg-[#faf9f6] p-10 text-center"><ShoppingBag className="mx-auto text-[#c8a45d]" size={34}/><h3 className="mt-4 text-xl font-black">Le catalogue arrive bientôt.</h3><p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-black/50">Les produits seront publiés progressivement. Les quatre univers sont prêts à accueillir la sélection Vitrine+.</p></div>}
      </div>
      <div className="mt-20 grid gap-4 border-t border-black/10 py-10 sm:grid-cols-3"><div className="flex gap-3"><Truck className="shrink-0 text-[#9a773d]"/><div><b className="text-sm">Livraison en France</b><p className="mt-1 text-xs text-black/50">À domicile ou en point relais selon le produit.</p></div></div><div className="flex gap-3"><ShieldCheck className="shrink-0 text-[#9a773d]"/><div><b className="text-sm">Commande suivie</b><p className="mt-1 text-xs text-black/50">Chaque commande est suivie par Vitrine+.</p></div></div><div className="flex gap-3"><PackageCheck className="shrink-0 text-[#9a773d]"/><div><b className="text-sm">Emballage Vitrine+</b><p className="mt-1 text-xs text-black/50">Préparation et emballage personnalisé.</p></div></div></div>
    </section>
    {addedProduct&&<AddedToCartNotice product={addedProduct} onClose={()=>setAddedProduct(null)}/>}
  </div>;
}
export function ShopCategoryPage() {
  const { categoryId } = useParams();
  const { products, loading, error } = useStoreData();
  const [cart, setCart] = useState<CartLine[]>(readCart);
  const [addedProduct,setAddedProduct] = useState<ShopProduct|null>(null);
  const category = categories.find((item) => item.id === categoryId);
  const visible = products.filter((product) => product.status === "published" && product.category === categoryId);

  const add = (product: ShopProduct) => {
    const next = [...cart];
    const existing = next.find((item) => item.product.id === product.id);
    if (existing) existing.quantity += 1;
    else next.push({ product, quantity: 1 });
    setCart(next);
    saveCart(next);
    setAddedProduct(product);
  };

  if (!category) {
    return <div className="mx-auto max-w-3xl px-6 py-40 text-center"><h1 className="text-3xl font-black">Catégorie introuvable</h1><p className="mt-3 text-sm text-black/50">Cette catégorie n’existe pas ou n’est plus disponible.</p><Link className="mt-5 inline-block underline" to="/boutique">Retour à la boutique</Link></div>;
  }

  return <div className="bg-white pt-28">
    <section className="mx-auto max-w-7xl px-6 pb-24 pt-8 lg:px-8">
      <Link to="/boutique" className="inline-flex items-center gap-2 text-sm text-black/50 transition hover:text-black"><ArrowLeft size={15}/> Retour à la boutique</Link>
      <header className="mt-8 overflow-hidden rounded-[2rem] bg-[#090909] px-7 py-12 text-white sm:px-12 sm:py-16">
        <p className="text-[10px] font-extrabold uppercase tracking-[.28em] text-[#d8b873]">Boutique Vitrine+ · {category.eyebrow}</p>
        <h1 className="display mt-5 max-w-3xl text-4xl font-black leading-[1.02] sm:text-6xl">{category.name}</h1>
        <p className="mt-5 max-w-2xl text-sm leading-7 text-white/60">{category.description}</p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <span className="rounded-full border border-white/15 px-4 py-2 text-xs text-white/70">{loading ? "Chargement…" : `${visible.length} produit${visible.length > 1 ? "s" : ""}`}</span>
          <Link to="/panier" className="inline-flex items-center gap-2 rounded-full bg-[#c8a45d] px-5 py-2.5 text-xs font-extrabold text-black"><ShoppingBag size={15}/> Panier ({cart.reduce((total, item) => total + item.quantity, 0)})</Link>
        </div>
      </header>

      <div className="mt-14 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-[10px] font-extrabold uppercase tracking-[.25em] text-[#9a773d]">Notre sélection</p><h2 className="display mt-3 text-3xl font-black sm:text-4xl">Les produits {category.name}</h2></div>
        <Link to="/boutique" className="text-sm font-bold underline underline-offset-4">Voir tous les univers</Link>
      </div>
      {error && <p className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {loading ? <p className="py-12 text-sm text-black/45">Chargement des produits…</p> : visible.length ? <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{visible.map((product) => <ProductCard key={product.id} product={product} add={add}/>)}</div> : <div className="mt-8 rounded-[1.5rem] border border-dashed border-black/15 bg-[#faf9f6] p-10 text-center"><ShoppingBag className="mx-auto text-[#c8a45d]" size={34}/><h3 className="mt-4 text-xl font-black">Les produits arrivent bientôt.</h3><p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-black/50">Aucun produit n’est actuellement publié dans cet univers. Retrouvez prochainement notre sélection {category.name.toLowerCase()}.</p><Link to="/boutique" className="mt-5 inline-flex rounded-full bg-[#090909] px-6 py-3 text-sm font-bold text-white">Explorer les autres catégories</Link></div>}
    </section>
    {addedProduct&&<AddedToCartNotice product={addedProduct} onClose={()=>setAddedProduct(null)}/>}
  </div>;
}

export function ShopProduct() {
  const { slug } = useParams();
  const [product, setProduct] = useState<ShopProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [cart, setCart] = useState<CartLine[]>(readCart);
  const [addedProduct,setAddedProduct] = useState<ShopProduct|null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    if (!slug) { setProduct(null); setLoading(false); return; }
    shopApi<{ product: ShopProduct }>(undefined, `action=product_detail&slug=${encodeURIComponent(slug)}`)
      .then((data) => { if (active) setProduct(data.product); })
      .catch((error) => { if (active) { setProduct(null); setLoadError(error instanceof Error ? error.message : "Impossible de charger ce produit."); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

  const add = () => {
    if (!product) return;
    const next = [...cart];
    const line = next.find((item) => item.product.id === product.id);
    if (line) line.quantity += 1;
    else next.push({ product, quantity: 1 });
    setCart(next);
    saveCart(next);
    setAddedProduct(product);
  };

  if (loading) return <div className="pt-40 text-center">Chargement de la fiche produit…</div>;
  if (!product) return <div className="mx-auto max-w-3xl px-6 py-40 text-center"><h1 className="text-3xl font-black">Produit introuvable</h1><p className="mt-3 text-sm text-black/50">{loadError || "Ce produit n’existe pas ou n’est plus publié."}</p><Link className="mt-5 inline-block underline" to="/boutique">Retour à la boutique</Link></div>;

  return <><div className="mx-auto grid max-w-6xl gap-10 px-6 pb-24 pt-36 md:grid-cols-2">
    <div className="flex aspect-square items-center justify-center overflow-hidden rounded-[2rem] bg-[#f4f3ef]">{product.image_url ? <img src={product.image_url} alt={product.name} className="h-full w-full object-cover"/> : <ShoppingBag size={70} className="text-black/20"/>}</div>
    <div className="py-4"><Link to="/boutique" className="inline-flex items-center gap-2 text-sm text-black/50"><ArrowLeft size={15}/> Boutique</Link>
      <p className="mt-10 text-[10px] font-extrabold uppercase tracking-[.2em] text-[#9a773d]">{categories.find((category) => category.id === product.category)?.name}</p>
      <h1 className="display mt-3 text-4xl font-black">{product.name}</h1>
      {product.sku && <p className="mt-2 text-xs text-black/40">Référence : {product.sku}</p>}
      <p className="mt-5 text-2xl font-black">{euro(product.price)}</p>
      {product.short_description && <p className="mt-5 text-base font-semibold leading-7">{product.short_description}</p>}
      {product.description && <p className="mt-4 whitespace-pre-line text-sm leading-7 text-black/60">{product.description}</p>}
      <p className="mt-6 rounded-xl bg-[#f7f6f2] p-4 text-xs leading-6 text-black/55">{product.stock_status === "available" ? "Produit indiqué comme disponible." : product.stock_status === "unavailable" ? "Produit actuellement indisponible. Contacte Vitrine+ pour plus d’informations." : "Produit proposé à la commande. La disponibilité, les frais et le délai de livraison sont confirmés avant validation définitive."}</p>
      <button disabled={product.stock_status === "unavailable"} onClick={add} className="vp-primary-button mt-6 w-full rounded-full bg-[#080808] px-6 py-4 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-40">{product.stock_status === "unavailable" ? "Indisponible" : "Ajouter au panier"}</button>
      <Link to="/panier" className="mt-3 block text-center text-sm font-bold underline">Voir le panier ({cart.reduce((n, item) => n + item.quantity, 0)})</Link>
    </div>
  </div>{addedProduct&&<AddedToCartNotice product={addedProduct} onClose={()=>setAddedProduct(null)}/>}</>;
}
export function ShopCart() {
  const [cart,setCart]=useState<CartLine[]>(readCart); const update=(next:CartLine[])=>{setCart(next);saveCart(next);};
  const total=useMemo(()=>cart.reduce((n,x)=>n+x.product.price*x.quantity,0),[cart]);
  return <div className="mx-auto max-w-5xl px-6 pb-24 pt-36"><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#9a773d]">Votre sélection</p><h1 className="display mt-3 text-4xl font-black">Mon panier</h1>{!cart.length?<div className="mt-10 rounded-3xl bg-[#f7f6f2] p-10 text-center"><ShoppingBag className="mx-auto" size={34}/><p className="mt-4 font-bold">Votre panier est vide.</p><Link to="/boutique" className="vp-primary-button mt-5 inline-block rounded-full bg-[#080808] px-6 py-3 text-sm font-bold">Découvrir la boutique</Link></div>:<><div className="mt-8 divide-y divide-black/10 border-y border-black/10">{cart.map(line=><div key={line.product.id} className="flex flex-wrap items-center gap-4 py-5"><div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl bg-[#f4f3ef]">{line.product.image_url?<img src={line.product.image_url} className="h-full w-full object-cover" alt=""/>:<ShoppingBag/>}</div><div className="min-w-0 flex-1"><b>{line.product.name}</b><p className="mt-1 text-sm text-black/50">{euro(line.product.price)}</p></div><div className="flex items-center gap-3"><button onClick={()=>update(cart.map(x=>x.product.id===line.product.id?{...x,quantity:Math.max(1,x.quantity-1)}:x))} aria-label="Diminuer"><Minus size={16}/></button><span>{line.quantity}</span><button onClick={()=>update(cart.map(x=>x.product.id===line.product.id?{...x,quantity:x.quantity+1}:x))} aria-label="Augmenter"><Plus size={16}/></button><button onClick={()=>update(cart.filter(x=>x.product.id!==line.product.id))} aria-label="Supprimer" className="ml-2 text-red-600"><Trash2 size={16}/></button></div><b className="w-24 text-right">{euro(line.product.price*line.quantity)}</b></div>)}</div><div className="ml-auto mt-8 max-w-sm"><div className="flex justify-between text-sm"><span>Sous-total</span><b>{euro(total)}</b></div><p className="mt-2 text-xs leading-5 text-black/45">Frais de port gratuits, quel que soit le mode de livraison.</p><Link to="/commande" className="vp-primary-button mt-6 block rounded-full bg-[#080808] px-6 py-4 text-center text-sm font-extrabold">Continuer ma commande</Link></div></>}</div>;
}
export function ShopCheckout() {
  const [cart,setCart]=useState<CartLine[]>(readCart); const [settings,setSettings]=useState<ShopSettings|null>(null);
  const [form,setForm]=useState({name:"",email:"",phone:"",company:"",method:"home",address:"",address2:"",postal_code:"",city:"",country:"France",relay:"",note:"",website:""});
  const [giftCode,setGiftCode]=useState(""); const [giftPreview,setGiftPreview]=useState<{discount:number;remaining:number;code:string}|null>(null); const [giftBusy,setGiftBusy]=useState(false);
  const [busy,setBusy]=useState(false); const [paidByGiftCard,setPaidByGiftCard]=useState(false); const [acceptedTerms,setAcceptedTerms]=useState(false); const [done,setDone]=useState(""); const [doneEmailSent,setDoneEmailSent]=useState<boolean|null>(null); const [doneEmailMessage,setDoneEmailMessage]=useState(""); const [error,setError]=useState(""); const [giftError,setGiftError]=useState("");
  useEffect(()=>{shopApi<{settings:ShopSettings}>(undefined,"action=public").then(d=>setSettings(d.settings)).catch(()=>{});},[]);
  const subtotal=cart.reduce((n,x)=>n+x.product.price*x.quantity,0);
  const payable=Math.max(0,subtotal-(giftPreview?.discount??0));
  const change=(k:string,v:string)=>setForm(f=>({...f,[k]:v}));
  async function applyGiftCode(){setGiftBusy(true);setGiftError("");setGiftPreview(null);try{const r=await shopApi<{discount:number;remaining:number;code:string}>({action:"giftcard_validate",code:giftCode,subtotal});setGiftPreview(r);}catch(e){setGiftError(e instanceof Error?e.message:"Code cadeau invalide.");}finally{setGiftBusy(false);}}
  async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError("");try{const r=await shopApi<{reference:string;total:number;giftcard_discount:number;paid_by_giftcard?:boolean;confirmation_email_sent?:boolean;email_message?:string}>({action:"order_create",customer:{name:form.name,email:form.email,phone:form.phone,company:form.company},delivery:{method:form.method,address:form.address,address2:form.address2,postal_code:form.postal_code,city:form.city,country:form.country,relay:form.relay},items:cart.map(x=>({product_id:x.product.id,quantity:x.quantity})),giftcard_code:giftPreview?giftPreview.code:"",note:form.note,website:form.website});setCart([]);saveCart([]);if(r.paid_by_giftcard){setPaidByGiftCard(true);setDone(r.reference);}else{await startStripeCheckout({kind:"shop_order",reference:r.reference});}}catch(err){setError(err instanceof Error?err.message:"Commande impossible.");}finally{setBusy(false);}}
  if(done)return <div className="mx-auto max-w-2xl px-6 py-40 text-center"><CheckCircle2 className="mx-auto text-green-700" size={50}/><h1 className="mt-5 text-3xl font-black">Commande enregistrée.</h1><p className="mt-3 text-sm leading-7 text-black/60">Votre référence : <b>{done}</b>. {paidByGiftCard?"Votre commande a été intégralement réglée avec votre bon cadeau.":"Les frais de port sont gratuits. Vous allez être redirigé vers le paiement sécurisé Stripe pour régler votre commande. La commande sera confirmée après validation du paiement."}</p>{doneEmailSent===false&&<p className="mt-5 rounded-xl bg-amber-50 p-4 text-left text-sm text-amber-900">Votre commande est bien enregistrée, mais l’e-mail de confirmation n’a pas pu être envoyé. Vérifiez votre adresse ou contactez contact@vitrineplus.fr. {doneEmailMessage}</p>}{doneEmailSent===true&&<p className="mt-4 text-sm text-green-700">Un e-mail de confirmation a été accepté par notre serveur d’envoi. Pensez à vérifier vos courriers indésirables.</p>}<Link to="/boutique" className="vp-primary-button mt-8 inline-block rounded-full bg-[#080808] px-6 py-3 text-sm font-bold">Retour à la boutique</Link></div>;
  if(!cart.length)return <div className="px-6 py-40 text-center">Votre panier est vide. <Link to="/boutique" className="underline">Retour à la boutique</Link></div>;
  return <div className="mx-auto grid max-w-6xl gap-12 px-6 pb-24 pt-36 lg:grid-cols-[1fr_360px]"><div><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#9a773d]">Dernière étape</p><h1 className="display mt-3 text-4xl font-black">Votre commande</h1><form onSubmit={submit} className="mt-8 grid gap-5"><div className="grid gap-4 sm:grid-cols-2"><Field label="Nom et prénom" value={form.name} onChange={v=>change("name",v)} required/><Field label="E-mail" type="email" value={form.email} onChange={v=>change("email",v)} required/><Field label="Téléphone" value={form.phone} onChange={v=>change("phone",v)} required/><Field label="Entreprise (facultatif)" value={form.company} onChange={v=>change("company",v)}/></div>
  <div className="rounded-2xl border border-[#c8a45d]/40 bg-[#fbf9f4] p-5"><h2 className="font-extrabold">Vous avez un bon cadeau Vitrine+ ?</h2><p className="mt-1 text-xs leading-5 text-black/50">Saisissez votre code pour déduire sa valeur du montant de votre commande.</p><div className="mt-3 flex flex-wrap gap-2"><input value={giftCode} onChange={e=>{setGiftCode(e.target.value.toUpperCase());setGiftPreview(null);setGiftError("");}} placeholder="Ex. VPLUS-XXXXXXXX" className="min-w-0 flex-1 rounded-xl border border-black/15 bg-white px-3 py-3 text-sm uppercase"/><button type="button" disabled={giftBusy||!giftCode.trim()} onClick={()=>void applyGiftCode()} className="rounded-xl bg-[#090909] px-5 py-3 text-sm font-bold text-white disabled:opacity-40">{giftBusy?"Vérification…":"Appliquer"}</button></div>{giftError&&<p className="mt-2 text-xs font-semibold text-red-700">{giftError}</p>}{giftPreview&&<p className="mt-2 text-xs font-semibold text-emerald-800">Bon cadeau validé : {euro(giftPreview.discount)} déduits. Solde du bon avant achat : {euro(giftPreview.remaining)}.</p>}</div>
  <div className="border-t border-black/10 pt-5"><h2 className="font-extrabold">Livraison</h2><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="rounded-xl border p-4 text-sm"><input type="radio" checked={form.method==="home"} onChange={()=>change("method","home")}/> À domicile</label><label className="rounded-xl border p-4 text-sm"><input type="radio" checked={form.method==="relay"} onChange={()=>change("method","relay")}/> Point relais</label></div><div className="mt-4 grid gap-4 sm:grid-cols-2"><Field label="Adresse (numéro et voie)" value={form.address} onChange={v=>change("address",v)} required/><Field label="Complément d’adresse (facultatif)" value={form.address2} onChange={v=>change("address2",v)}/><Field label="Code postal" value={form.postal_code} onChange={v=>change("postal_code",v)} required/><Field label="Ville" value={form.city} onChange={v=>change("city",v)} required/><Field label="Pays" value={form.country} onChange={v=>change("country",v)} required/>{form.method==="relay"&&<div className="sm:col-span-2"><Field label="Point relais souhaité ou préférence" value={form.relay} onChange={v=>change("relay",v)} required/></div>}</div></div><div><label className="block text-sm font-bold">Précisions (facultatif)<textarea value={form.note} onChange={e=>change("note",e.target.value)} rows={3} className="mt-2 w-full rounded-xl border border-black/15 p-3 text-sm"/></label></div><div className="hidden"><label>Site web<input value={form.website} onChange={e=>change("website",e.target.value)} tabIndex={-1} autoComplete="off"/></label></div>{error&&<p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<label className="flex items-start gap-3 text-xs leading-5 text-black/60"><input type="checkbox" required checked={acceptedTerms} onChange={e=>setAcceptedTerms(e.target.checked)} className="mt-1 h-4 w-4 accent-[#080808]"/><span>J’ai lu et j’accepte les <Link to="/conditions-generales-de-vente" target="_blank" className="font-bold text-black underline underline-offset-2">conditions générales de vente</Link>.</span></label><button disabled={busy||!acceptedTerms} className="vp-primary-button rounded-full bg-[#080808] px-6 py-4 text-sm font-extrabold disabled:opacity-50">{busy?"Envoi…":"Commander avec obligation de paiement"}</button><p className="text-xs leading-5 text-black/45">Après validation de votre commande, vous serez redirigé vers le paiement sécurisé Stripe. Les frais de port sont gratuits. La préparation débute après confirmation du paiement.</p></form></div><aside className="h-fit rounded-3xl bg-[#f7f6f2] p-6"><h2 className="font-extrabold">Récapitulatif</h2>{cart.map(x=><div key={x.product.id} className="mt-4 flex justify-between gap-3 text-sm"><span>{x.product.name} × {x.quantity}</span><b>{euro(x.product.price*x.quantity)}</b></div>)}<div className="mt-5 flex justify-between border-t border-black/10 pt-4"><span>Sous-total</span><b>{euro(subtotal)}</b></div>{giftPreview&&<div className="mt-3 flex justify-between text-sm text-emerald-800"><span>Bon cadeau ({giftPreview.code})</span><b>− {euro(giftPreview.discount)}</b></div>}<div className="mt-3 flex justify-between border-t border-black/10 pt-4 text-lg"><b>Total à régler</b><b>{euro(payable)}</b></div><p className="mt-3 text-xs leading-5 text-black/50">Frais de port : gratuits. Le règlement s’effectue en ligne via Stripe après validation de la commande.</p>{settings?.shipping_note&&<p className="mt-3 text-xs text-black/45">{settings.shipping_note}</p>}</aside></div>;
}

function Field({label,value,onChange,type="text",required=false}:{label:string;value:string;onChange:(v:string)=>void;type?:string;required?:boolean}){return <label className="block text-sm font-bold">{label}<input type={type} required={required} value={value} onChange={e=>onChange(e.target.value)} className="mt-2 w-full rounded-xl border border-black/15 bg-white px-3 py-3 text-sm font-normal outline-none focus:border-[#c8a45d]"/></label>}
export function GiftCards() {
  const [amount,setAmount]=useState("50"); const [custom,setCustom]=useState(""); const [name,setName]=useState(""); const [email,setEmail]=useState(""); const [busy,setBusy]=useState(false); const [reference,setReference]=useState(""); const [error,setError]=useState("");
  async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError("");try{const r=await shopApi<{reference:string}>({action:"giftcard_order",amount:Number(custom||amount),name,email});await startStripeCheckout({kind:"gift_card",reference:r.reference});}catch(e){setError(e instanceof Error?e.message:"Impossible d'envoyer la demande.");}finally{setBusy(false);}}
  return <div className="mx-auto max-w-5xl px-6 pb-24 pt-36"><div className="grid gap-10 rounded-[2rem] bg-[#090909] p-8 text-white sm:p-12 md:grid-cols-2"><div><Gift className="text-[#d8b873]" size={36}/><p className="mt-6 text-[10px] font-extrabold uppercase tracking-[.2em] text-[#d8b873]">Vitrine+ · Bon cadeau</p><h1 className="display mt-3 text-4xl font-black">Offrez le choix.</h1><p className="mt-5 text-sm leading-7 text-white/60">Un bon cadeau numérique pour participer à un futur achat dans la boutique Vitrine+.</p><p className="mt-8 text-xs text-white/40">Validité : 6 mois à compter de l’émission. Montant minimum : 25 €. Le bon est transmis après réception et validation du paiement.</p></div><form onSubmit={submit} className="rounded-3xl bg-white p-6 text-black"><h2 className="text-xl font-black">Choisir un montant</h2><div className="mt-4 grid grid-cols-3 gap-2">{["25","50","100"].map(x=><button type="button" onClick={()=>{setAmount(x);setCustom("");}} className={`rounded-xl border p-3 font-bold ${amount===x&&!custom?"border-[#c8a45d] bg-[#fbf8f0]":""}`} key={x}>{x} €</button>)}</div><label className="mt-4 block text-xs font-bold">Ou montant libre (min. 25 €)<input type="number" min="25" step="1" value={custom} onChange={e=>setCustom(e.target.value)} className="mt-2 w-full rounded-xl border p-3 text-sm"/></label><label className="mt-4 block text-xs font-bold">Nom<input required value={name} onChange={e=>setName(e.target.value)} className="mt-2 w-full rounded-xl border p-3 text-sm"/></label><label className="mt-4 block text-xs font-bold">E-mail<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 w-full rounded-xl border p-3 text-sm"/></label>{error&&<p className="mt-3 text-sm text-red-600">{error}</p>}{reference?<p className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-800">Demande reçue : {reference}. Vitrine+ vous contacte pour confirmer le règlement.</p>:<button disabled={busy} className="vp-primary-button mt-5 w-full rounded-full bg-[#080808] px-5 py-4 text-sm font-extrabold">{busy?"Envoi…":"Demander ce bon cadeau"}</button>}<p className="mt-3 text-[10px] leading-4 text-black/45">La demande ne déclenche aucun débit. Le bon numérique est émis après validation du paiement.</p></form></div></div>;
}

export function ShopTracking() {
 const [params]=useSearchParams();
 const [reference,setReference]=useState(params.get("reference")||""); const [email,setEmail]=useState(params.get("email")||""); const [result,setResult]=useState<any>(null); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
 async function lookup(ref=reference,mail=email){setBusy(true);setError("");setResult(null);try{const d=await shopApi<{order:any}>(undefined,`action=order_lookup&reference=${encodeURIComponent(ref)}&email=${encodeURIComponent(mail)}`);setResult(d.order);}catch(e){setError(e instanceof Error?e.message:"Recherche impossible.");}finally{setBusy(false);}}
 async function submit(e:FormEvent){e.preventDefault();await lookup();}
 useEffect(()=>{const ref=params.get("reference")||"";const mail=params.get("email")||"";if(ref&&mail){setReference(ref);setEmail(mail);void lookup(ref,mail);}},[]);
 return <div className="mx-auto max-w-xl px-6 pb-24 pt-36"><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#9a773d]">Espace client</p><h1 className="display mt-3 text-4xl font-black">Suivre ma commande</h1><p className="mt-4 text-sm leading-6 text-black/55">Renseignez la référence reçue par e-mail et l’adresse utilisée lors de la commande.</p><form onSubmit={submit} className="mt-8 grid gap-4 rounded-3xl border border-black/10 p-6"><Field label="Référence de commande" value={reference} onChange={setReference} required/><Field label="Adresse e-mail" type="email" value={email} onChange={setEmail} required/><button disabled={busy} className="vp-primary-button rounded-full bg-[#080808] px-5 py-3 text-sm font-bold">{busy?"Recherche…":"Consulter le suivi"}</button>{error&&<p className="text-sm text-red-700">{error}</p>}</form>{result&&<div className="mt-6 rounded-2xl bg-[#f7f6f2] p-6"><b>{result.reference}</b><p className="mt-2 text-sm">Statut : <strong>{result.status}</strong></p><p className="mt-1 text-sm">Paiement : {result.payment_status}</p><p className="mt-1 text-sm">Montant : {result.total===null?"En cours de confirmation":euro(result.total)}</p>{result.tracking&&<p className="mt-1 text-sm">Numéro de suivi : {result.tracking}</p>}{result.tracking_url&&<a className="vp-primary-button mt-4 inline-flex rounded-full bg-[#080808] px-5 py-3 text-sm font-bold" href={result.tracking_url} target="_blank" rel="noreferrer">Ouvrir le suivi transporteur</a>}<p className="mt-4 text-xs text-black/45">Pour toute question, contactez contact@vitrineplus.fr.</p></div>}</div>;
}

export function ShopTerms() {
  const articles: [string, string][] = [
    ["Article 1 – Identification du vendeur", "La boutique en ligne accessible à l’adresse vitrineplus.fr/boutique est exploitée sous l’enseigne Vitrine+. Le vendeur contractuel est : Monsieur RADDUSO Anthony/Vitrine+, sous le statut de micro-entreprise, dont l’établissement est situé au 5 rue de la Croix d'Aymard, 13920 Saint-Mitre-Les-Remparts, immatriculé sous le numéro SIRET 990 950 008 00013. Adresse électronique : contact@vitrineplus.fr. Téléphone : 0608936645. TVA : TVA NON APPLICABLE, ART. 293 B DU CGI DE FRANCHISE EN BASE SI APPLICABLE."],
    ["Article 2 – Objet et champ d’application", "Les présentes conditions générales de vente (CGV) définissent les droits et obligations du vendeur et de toute personne passant commande sur la boutique Vitrine+. Elles s’appliquent aux ventes à distance de produits physiques proposées aux consommateurs et, dans la mesure où les dispositions sont pertinentes, aux clients professionnels. Les conditions particulières communiquées et expressément acceptées pour une commande complètent les présentes CGV."],
    ["Article 3 – Produits et informations", "Les produits sont présentés avec leurs caractéristiques essentielles, visuels, références et informations disponibles au moment de leur mise en ligne. Les photographies et illustrations sont présentées à titre de représentation et ne constituent pas un engagement contractuel sur des éléments non essentiels. Le client est invité à lire la fiche produit et à demander toute précision utile avant de confirmer son achat. Les caractéristiques techniques, accessoires inclus, compatibilités et éventuelles restrictions sont celles indiquées sur la fiche produit ou dans la confirmation de commande."],
    ["Article 4 – Disponibilité et approvisionnement", "Les produits sont généralement approvisionnés à la commande et Vitrine+ ne garantit pas la détention d’un stock permanent. Toute demande est soumise à vérification de disponibilité auprès du fournisseur. Si un produit devient indisponible après la demande, Vitrine+ en informe le client et lui propose, selon le cas, un nouveau délai, un produit alternatif soumis à son accord ou l’annulation de la demande avec remboursement de toute somme éventuellement versée."],
    ["Article 5 – Prix", "Les prix affichés sur le site sont indiqués en euros. Le régime de TVA applicable est celui du vendeur à la date de la vente ; les mentions fiscales figurant sur la confirmation et la facture font foi. Les frais de port sont actuellement gratuits pour les commandes livrées en France métropolitaine, à domicile ou en point relais, sous réserve de l’éligibilité de la destination et du produit. Aucun supplément ne peut être facturé sans information préalable et accord exprès du client."],
    ["Article 6 – Commande et formation du contrat", "Le client sélectionne les produits, vérifie le récapitulatif de son panier, renseigne les coordonnées et informations de livraison, puis confirme avoir pris connaissance des présentes CGV. Avant validation, il lui appartient de vérifier et corriger les éventuelles erreurs. Le clic sur le bouton « Commander avec obligation de paiement » constitue une commande ferme et entraîne une obligation de paiement du montant affiché. Le client est ensuite redirigé vers la page de paiement sécurisée de Stripe afin de régler sa commande. La commande n’est considérée comme payée qu’après confirmation électronique du paiement par le prestataire et vérification par Vitrine+. Un e-mail récapitulatif ou de confirmation est adressé au client. Le contrat est conclu sous réserve des dispositions légales applicables et de la disponibilité du produit. En cas d’indisponibilité avérée, Vitrine+ en informe le client et procède, selon le choix du client et les règles applicables, à une solution de remplacement acceptée ou au remboursement des sommes versées."],
    ["Article 7 – Commande et exactitude des informations", "Le client s’engage à fournir des informations exactes et à jour, notamment ses coordonnées, son adresse de livraison et son adresse électronique. Il lui appartient de vérifier le récapitulatif transmis par Vitrine+ et de signaler sans délai toute erreur. Vitrine+ peut demander les informations nécessaires à la bonne exécution de la commande. Les échanges relatifs à la commande sont conservés dans la mesure nécessaire à son suivi et au respect des obligations légales."],
    ["Article 8 – Paiement", "Le paiement des commandes de produits est réalisé en ligne via la solution de paiement sécurisée Stripe. Les moyens de paiement effectivement disponibles sont présentés au client sur la page de paiement au moment de la commande. Le montant total à régler, comprenant le prix des produits et les frais de livraison applicables (actuellement gratuits en France métropolitaine), est affiché avant la validation définitive. Le client est redirigé vers l’interface de paiement hébergée par Stripe ; les données complètes de sa carte ne sont pas collectées ni stockées par Vitrine+. La commande est considérée comme réglée uniquement après confirmation du paiement par Stripe et réception de l’événement de confirmation par le serveur de Vitrine+. La préparation et l’approvisionnement débutent après cette confirmation. En cas d’échec, d’abandon ou de refus du paiement, la commande reste en attente et peut être annulée."],
    ["Article 9 – Livraison", "Les livraisons sont proposées en France métropolitaine, à domicile ou en point relais selon le produit, la destination et les possibilités du transporteur. Les frais de port sont actuellement gratuits. Le délai estimatif communiqué sur la fiche produit ou par e-mail est donné avant l’expédition ; il doit être pris en compte dans la confirmation de commande. En cas d’impossibilité de respecter le délai annoncé, Vitrine+ informe le client et applique les droits prévus par le Code de la consommation, notamment les règles relatives à la résolution du contrat en cas de défaut de livraison dans le délai légal ou convenu."],
    ["Article 10 – Réception et transfert des risques", "Le client doit vérifier l’état apparent du colis et des produits à la réception. En cas d’avarie, de colis endommagé ou de produit manquant, il est recommandé de formuler des réserves précises auprès du transporteur et d’en informer Vitrine+ rapidement, sans que cette démarche ne réduise les droits légaux du client. Pour un consommateur, le risque de perte ou d’endommagement est transféré lorsqu’il prend physiquement possession du bien, ou à la personne qu’il a désignée autre que le transporteur proposé par le vendeur, conformément aux dispositions légales."],
    ["Article 11 – Droit de rétractation des consommateurs", "Pour les ventes à distance, le consommateur dispose en principe d’un délai légal de quatorze (14) jours pour exercer son droit de rétractation, sans avoir à motiver sa décision. Pour un bien, ce délai court à compter du lendemain de sa réception. Le consommateur informe Vitrine+ de sa décision par une déclaration dénuée d’ambiguïté envoyée au 5 rue de la Croix d'Aymard, 13920 Saint-Mitre-Les-Remparts ou à contact@vitrineplus.fr, en indiquant ses coordonnées et la référence de commande. Il peut utiliser le formulaire type reproduit en fin de CGV, sans y être obligé. Le bien doit ensuite être renvoyé sans retard excessif et au plus tard dans les quatorze jours suivant la communication de la décision de rétractation."],
    ["Article 12 – Effets de la rétractation et frais de retour", "En cas de rétractation valable, Vitrine+ rembourse les sommes dues, y compris les frais de livraison standard initiaux lorsqu’ils sont applicables, dans les délais légaux et au plus tard quatorze jours à compter de l’information de la décision du consommateur. Pour une vente de biens, le remboursement peut être différé jusqu’à récupération du bien ou jusqu’à réception d’une preuve de son expédition, la date retenue étant celle du premier de ces faits. Le remboursement est effectué, lorsque cela est techniquement possible, via le moyen de paiement initial utilisé lors de la commande, par l’intermédiaire de Stripe, sauf accord exprès du consommateur pour un autre moyen sans frais. Les frais directs de renvoi sont à la charge du consommateur uniquement si celui-ci en a été informé avant la vente. Le consommateur n’est responsable qu’en cas de dépréciation résultant de manipulations allant au-delà de celles nécessaires pour établir la nature, les caractéristiques et le bon fonctionnement du bien."],
    ["Article 13 – Exceptions au droit de rétractation", "Le droit de rétractation ne s’applique pas dans les cas limitativement prévus par la loi. Cela peut notamment concerner les biens confectionnés selon les spécifications du consommateur ou nettement personnalisés, les biens susceptibles de se détériorer ou de se périmer rapidement, certains biens scellés qui ne peuvent être renvoyés pour des raisons d’hygiène ou de protection de la santé lorsqu’ils ont été descellés après livraison, ainsi que les contenus numériques fournis sans support matériel lorsque les conditions légales de renonciation expresse et de reconnaissance de la perte du droit sont réunies. Toute exception applicable sera portée à la connaissance du client avant la conclusion de la vente."],
    ["Article 14 – Garanties légales", "Les produits vendus aux consommateurs bénéficient de la garantie légale de conformité prévue aux articles L.217-3 et suivants du Code de la consommation, ainsi que de la garantie contre les défauts cachés prévue aux articles 1641 et suivants du Code civil. Le vendeur professionnel est le débiteur de ces garanties. Pour la garantie légale de conformité, le consommateur dispose des droits de mise en conformité dans les conditions, délais et limites prévus par la loi, notamment la réparation ou le remplacement, puis le cas échéant la réduction du prix ou la résolution du contrat. L’action fondée sur la garantie légale de conformité se prescrit par deux ans à compter de la délivrance du bien. La garantie des vices cachés permet, dans les conditions légales, de demander la résolution de la vente ou une réduction du prix. Ces garanties s’exercent sans frais pour le consommateur et indépendamment de toute garantie commerciale éventuelle."],
    ["Article 15 – Clients professionnels", "Lorsqu’un client agit à des fins entrant dans le cadre de son activité professionnelle, les règles protectrices propres aux consommateurs, notamment le droit légal de rétractation des consommateurs, ne s’appliquent pas sauf disposition impérative contraire. Les conditions de paiement, délais, pénalités de retard et indemnité forfaitaire pour frais de recouvrement sont précisés sur le devis ou la facture. Lorsque les dispositions du Code de commerce relatives aux délais de paiement s’appliquent, les pénalités de retard et l’indemnité forfaitaire légale de recouvrement sont dues dans les conditions prévues par ce code."],
    ["Article 16 – Bons cadeaux numériques", "Les bons cadeaux Vitrine+ sont proposés sous format numérique, pour un montant minimum de 25 euros. Leur durée de validité est de six (6) mois à compter de leur émission. Ils sont transmis par voie électronique après réception et validation du paiement. Sauf indication contraire écrite, ils sont utilisables pour un achat éligible dans la boutique Vitrine+, dans la limite de leur valeur et avant leur date d’expiration. Ils ne sont pas cumulables avec les promotions en cours. Les modalités d’utilisation, de fractionnement, de solde restant et de traitement d’une demande de rétractation sont précisées au moment de l’achat et dans le message d’émission. Les règles légales relatives aux contrats à distance et aux contenus ou services numériques demeurent applicables."],
    ["Article 17 – Abonnements et prestations numériques", "Les abonnements éventuellement proposés par Vitrine+, notamment Le Journal Vitrine+ et les formules de maintenance, sont facturés selon la périodicité, le prix et les conditions affichés au moment de la souscription. Sauf indication contraire affichée avant le paiement, un abonnement mensuel est renouvelé automatiquement à chaque échéance et le paiement correspondant est présenté via Stripe. Le client est informé du prix et de la périodicité avant de confirmer son engagement. Les modalités de résiliation, leur date d’effet et les éventuelles conséquences sur les services sont précisées sur la page de souscription ou dans les conditions particulières applicables. La résiliation n’annule pas les sommes déjà exigibles au titre d’une période commencée, sous réserve des droits impératifs du consommateur."],
    ["Article 18 – Réclamations et service client", "Pour toute question, difficulté ou réclamation, le client peut contacter Vitrine+ à contact@vitrineplus.fr en indiquant son nom, la référence de commande et l’objet de sa demande. Vitrine+ s’efforce d’apporter une réponse dans un délai raisonnable. Cette démarche amiable ne prive pas le consommateur de ses droits légaux ni de la possibilité de recourir à un dispositif de règlement extrajudiciaire des litiges."],
    ["Article 19 – Médiation de la consommation", "Conformément aux dispositions du Code de la consommation, le consommateur peut recourir gratuitement à un médiateur de la consommation en vue de la résolution amiable d’un litige, après avoir adressé une réclamation écrite préalable à Vitrine+ et en l’absence de solution satisfaisante. Médiateur désigné par le vendeur : Tribunal Judiciaire, 40 boulevard Carnot, 13100 Aix-en-Provence, tj1-aix-en-provence@justice.fr. Ces coordonnées doivent correspondre à un médiateur auquel le vendeur a effectivement adhéré et qui est compétent pour son secteur. Elles doivent impérativement être renseignées avant toute vente aux consommateurs."],
    ["Article 20 – Données personnelles", "Les données personnelles collectées lors d’une demande ou d’une commande sont utilisées pour gérer les demandes, commandes, paiements, livraisons, relations clients et obligations comptables ou légales. Les données sont accessibles aux seules personnes et prestataires qui en ont besoin pour ces finalités. Le client dispose des droits prévus par la réglementation applicable, notamment les droits d’accès, de rectification, d’effacement, de limitation et, lorsque les conditions sont réunies, d’opposition et de portabilité. Il peut exercer ses droits à contact@vitrineplus.fr. La politique de confidentialité du site précise les durées de conservation, les destinataires et les modalités de réclamation auprès de la CNIL."],
    ["Article 21 – Propriété intellectuelle", "Les textes, éléments graphiques, logos, photographies, visuels et contenus de la boutique sont protégés par les règles relatives à la propriété intellectuelle. Ils ne peuvent être reproduits, adaptés ou exploités sans autorisation préalable des titulaires des droits, sauf exceptions prévues par la loi."],
    ["Article 22 – Responsabilité et force majeure", "Vitrine+ est responsable de la bonne exécution des obligations lui incombant dans les conditions prévues par la loi. Sa responsabilité ne saurait être engagée en cas d’inexécution imputable au client, au fait imprévisible et insurmontable d’un tiers ou à un cas de force majeure au sens de la loi et de la jurisprudence. Aucune stipulation des présentes CGV n’a pour effet de supprimer ou limiter un droit impératif reconnu au consommateur."],
    ["Article 23 – Droit applicable et litiges", "Les présentes CGV sont soumises au droit français. En cas de litige, les parties rechercheront d’abord une solution amiable. À défaut, les juridictions compétentes seront déterminées conformément aux règles légales applicables, sans priver le consommateur des règles impératives de compétence dont il bénéficie."],
    ["Article 24 – Mise à jour des CGV", "Vitrine+ peut mettre à jour les présentes CGV pour tenir compte de l’évolution de son activité ou de la réglementation. La version applicable à une commande est celle portée à la connaissance du client et acceptée au moment de la conclusion du contrat. La date de mise à jour doit être indiquée sur cette page."]
  ];

  return (
    <div className="bg-[#f7f7f5] px-5 pb-24 pt-32 sm:px-8 sm:pt-40">
      <div className="mx-auto max-w-4xl">
        <Link to="/boutique" className="inline-flex items-center gap-2 text-xs font-semibold text-black/45 transition hover:text-black"><ArrowLeft size={14}/> Retour à la boutique</Link>
        <header className="mt-8 rounded-[2rem] bg-[#090909] px-7 py-10 text-white sm:px-12 sm:py-14">
          <p className="text-[10px] font-bold uppercase tracking-[.25em] text-[#d8b873]">Vitrine+ · Informations contractuelles</p>
          <h1 className="display mt-5 max-w-3xl text-4xl font-semibold leading-[1.04] tracking-[-.045em] sm:text-5xl">Conditions générales de vente.</h1>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-white/60">Version en vigueur en date du 28 novembre 2026.</p>
        </header>
      
        <div className="mt-8 rounded-[1.8rem] border border-black/[.06] bg-white px-6 py-2 shadow-[0_12px_50px_rgba(0,0,0,.035)] sm:px-10">
          {articles.map(([heading, body], index) => (
            <section key={heading} className="border-b border-black/[.07] py-7 last:border-0">
              <p className="text-[9px] font-bold uppercase tracking-[.18em] text-[#a1844c]">Dispositions · {String(index + 1).padStart(2, "0")}</p>
              <h2 className="mt-2 text-base font-semibold tracking-[-.02em] text-[#111] sm:text-lg">{heading}</h2>
              <p className="mt-3 text-[13px] leading-7 text-black/60">{body}</p>
            </section>
          ))}
        </div>
        <section className="mt-8 rounded-[1.8rem] border border-black/[.06] bg-white p-6 sm:p-10">
          <p className="text-[9px] font-bold uppercase tracking-[.18em] text-[#a1844c]">Annexe</p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight">Formulaire type de rétractation</h2>
          <p className="mt-3 text-sm leading-7 text-black/60">(Veuillez compléter et renvoyer le présent formulaire uniquement si vous souhaitez vous rétracter du contrat.)</p>
          <div className="mt-5 space-y-4 text-sm leading-7 text-black/65">
            <p>À l’attention de : Vitrine+ – contact@vitrineplus.fr</p>
            <p>Je vous notifie par la présente ma rétractation du contrat portant sur la vente du bien ci-dessous :</p>
            <p>Commandé le : ____________________  /  Reçu le : ____________________</p>
            <p>Nom du consommateur : __________________________________________</p>
            <p>Adresse du consommateur : _______________________________________</p>
            <p>Référence de commande : ________________________________________</p>
            <p>Date : ____________________  Signature (uniquement en cas de notification papier) : ____________________</p>
          </div>
        </section>
        </div>
    </div>
  );
}
