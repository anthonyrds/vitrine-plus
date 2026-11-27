import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, ArrowLeft, ShoppingBag, ShieldCheck, Truck, PackageCheck, Gift, Plus, Minus, Trash2, CheckCircle2 } from "lucide-react";
import { categories, euro, shopApi, type ShopProduct, type ShopSettings } from "../lib/shop";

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
  return <article className="group overflow-hidden rounded-[1.5rem] border border-black/10 bg-white">
    <Link to={`/boutique/${encodeURIComponent(product.slug)}`} className="block aspect-[4/3] overflow-hidden bg-[#f4f3ef]">
      {product.image_url ? <img src={product.image_url} alt={product.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /> : <div className="flex h-full items-center justify-center text-black/20"><ShoppingBag size={46}/></div>}
    </Link>
    <div className="p-5">
      <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#9a773d]">{categories.find(c=>c.id===product.category)?.name}</p>
      <Link to={`/boutique/${encodeURIComponent(product.slug)}`} className="mt-2 block text-lg font-extrabold tracking-tight">{product.name}</Link>
      <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-6 text-black/50">{product.short_description}</p>
      <div className="mt-5 flex items-center justify-between gap-3">
        <span className="text-lg font-black">{euro(product.price)}</span>
        <button onClick={()=>add(product)} className="vp-primary-button rounded-full bg-[#080808] px-4 py-2.5 text-xs font-bold">Ajouter</button>
      </div>
    </div>
  </article>;
}
export function ShopHome() {
  const { products, loading, error } = useStoreData();
  const [cart,setCart] = useState<CartLine[]>(readCart);
  const add=(p:ShopProduct)=>{ const next=[...cart]; const found=next.find(x=>x.product.id===p.id); if(found) found.quantity++; else next.push({product:p,quantity:1}); setCart(next); saveCart(next); };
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
  </div>;
}
export function ShopCategoryPage() {
  const { categoryId } = useParams();
  const { products, loading, error } = useStoreData();
  const [cart, setCart] = useState<CartLine[]>(readCart);
  const category = categories.find((item) => item.id === categoryId);
  const visible = products.filter((product) => product.status === "published" && product.category === categoryId);

  const add = (product: ShopProduct) => {
    const next = [...cart];
    const existing = next.find((item) => item.product.id === product.id);
    if (existing) existing.quantity += 1;
    else next.push({ product, quantity: 1 });
    setCart(next);
    saveCart(next);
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
  </div>;
}

export function ShopProduct() {
  const { slug } = useParams();
  const [product, setProduct] = useState<ShopProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [cart, setCart] = useState<CartLine[]>(readCart);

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
  };

  if (loading) return <div className="pt-40 text-center">Chargement de la fiche produit…</div>;
  if (!product) return <div className="mx-auto max-w-3xl px-6 py-40 text-center"><h1 className="text-3xl font-black">Produit introuvable</h1><p className="mt-3 text-sm text-black/50">{loadError || "Ce produit n’existe pas ou n’est plus publié."}</p><Link className="mt-5 inline-block underline" to="/boutique">Retour à la boutique</Link></div>;

  return <div className="mx-auto grid max-w-6xl gap-10 px-6 pb-24 pt-36 md:grid-cols-2">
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
  </div>;
}
export function ShopCart() {
  const [cart,setCart]=useState<CartLine[]>(readCart); const update=(next:CartLine[])=>{setCart(next);saveCart(next);};
  const total=useMemo(()=>cart.reduce((n,x)=>n+x.product.price*x.quantity,0),[cart]);
  return <div className="mx-auto max-w-5xl px-6 pb-24 pt-36"><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#9a773d]">Votre sélection</p><h1 className="display mt-3 text-4xl font-black">Mon panier</h1>{!cart.length?<div className="mt-10 rounded-3xl bg-[#f7f6f2] p-10 text-center"><ShoppingBag className="mx-auto" size={34}/><p className="mt-4 font-bold">Votre panier est vide.</p><Link to="/boutique" className="vp-primary-button mt-5 inline-block rounded-full bg-[#080808] px-6 py-3 text-sm font-bold">Découvrir la boutique</Link></div>:<><div className="mt-8 divide-y divide-black/10 border-y border-black/10">{cart.map(line=><div key={line.product.id} className="flex flex-wrap items-center gap-4 py-5"><div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl bg-[#f4f3ef]">{line.product.image_url?<img src={line.product.image_url} className="h-full w-full object-cover" alt=""/>:<ShoppingBag/>}</div><div className="min-w-0 flex-1"><b>{line.product.name}</b><p className="mt-1 text-sm text-black/50">{euro(line.product.price)}</p></div><div className="flex items-center gap-3"><button onClick={()=>update(cart.map(x=>x.product.id===line.product.id?{...x,quantity:Math.max(1,x.quantity-1)}:x))} aria-label="Diminuer"><Minus size={16}/></button><span>{line.quantity}</span><button onClick={()=>update(cart.map(x=>x.product.id===line.product.id?{...x,quantity:x.quantity+1}:x))} aria-label="Augmenter"><Plus size={16}/></button><button onClick={()=>update(cart.filter(x=>x.product.id!==line.product.id))} aria-label="Supprimer" className="ml-2 text-red-600"><Trash2 size={16}/></button></div><b className="w-24 text-right">{euro(line.product.price*line.quantity)}</b></div>)}</div><div className="ml-auto mt-8 max-w-sm"><div className="flex justify-between text-sm"><span>Sous-total</span><b>{euro(total)}</b></div><p className="mt-2 text-xs leading-5 text-black/45">Frais de port gratuits, quel que soit le mode de livraison.</p><Link to="/commande" className="vp-primary-button mt-6 block rounded-full bg-[#080808] px-6 py-4 text-center text-sm font-extrabold">Continuer ma commande</Link></div></>}</div>;
}
export function ShopCheckout() {
  const [cart,setCart]=useState<CartLine[]>(readCart); const [settings,setSettings]=useState<ShopSettings|null>(null);
  const [form,setForm]=useState({name:"",email:"",phone:"",company:"",method:"home",address:"",address2:"",postal_code:"",city:"",country:"France",relay:"",note:"",website:""});
  const [busy,setBusy]=useState(false); const [done,setDone]=useState(""); const [doneEmailSent,setDoneEmailSent]=useState<boolean|null>(null); const [doneEmailMessage,setDoneEmailMessage]=useState(""); const [error,setError]=useState("");
  useEffect(()=>{shopApi<{settings:ShopSettings}>(undefined,"action=public").then(d=>setSettings(d.settings)).catch(()=>{});},[]);
  const subtotal=cart.reduce((n,x)=>n+x.product.price*x.quantity,0);
  const change=(k:string,v:string)=>setForm(f=>({...f,[k]:v}));
  async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError("");try{const r=await shopApi<{reference:string;confirmation_email_sent?:boolean;email_message?:string}>({action:"order_create",customer:{name:form.name,email:form.email,phone:form.phone,company:form.company},delivery:{method:form.method,address:form.address,address2:form.address2,postal_code:form.postal_code,city:form.city,country:form.country,relay:form.relay},items:cart.map(x=>({product_id:x.product.id,quantity:x.quantity})),note:form.note,website:form.website});setDone(r.reference);setDoneEmailSent(r.confirmation_email_sent??null);setDoneEmailMessage(r.email_message??"");setCart([]);saveCart([]);}catch(err){setError(err instanceof Error?err.message:"Commande impossible.");}finally{setBusy(false);}}
  if(done)return <div className="mx-auto max-w-2xl px-6 py-40 text-center"><CheckCircle2 className="mx-auto text-green-700" size={50}/><h1 className="mt-5 text-3xl font-black">Commande enregistrée.</h1><p className="mt-3 text-sm leading-7 text-black/60">Votre référence : <b>{done}</b>. Les frais de port sont gratuits. Un e-mail de confirmation contenant le montant à régler et les coordonnées bancaires de Vitrine+ vous a été envoyé. Pensez à indiquer votre référence de commande dans le libellé du virement.</p>{doneEmailSent===false&&<p className="mt-5 rounded-xl bg-amber-50 p-4 text-left text-sm text-amber-900">Votre commande est bien enregistrée, mais l’e-mail de confirmation n’a pas pu être envoyé. Vérifiez votre adresse ou contactez contact@vitrineplus.fr. {doneEmailMessage}</p>}{doneEmailSent===true&&<p className="mt-4 text-sm text-green-700">Un e-mail de confirmation a été accepté par notre serveur d’envoi. Pensez à vérifier vos courriers indésirables.</p>}<Link to="/boutique" className="vp-primary-button mt-8 inline-block rounded-full bg-[#080808] px-6 py-3 text-sm font-bold">Retour à la boutique</Link></div>;
  if(!cart.length)return <div className="px-6 py-40 text-center">Votre panier est vide. <Link to="/boutique" className="underline">Retour à la boutique</Link></div>;
  return <div className="mx-auto grid max-w-6xl gap-12 px-6 pb-24 pt-36 lg:grid-cols-[1fr_360px]"><div><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#9a773d]">Dernière étape</p><h1 className="display mt-3 text-4xl font-black">Votre commande</h1><form onSubmit={submit} className="mt-8 grid gap-5"><div className="grid gap-4 sm:grid-cols-2"><Field label="Nom et prénom" value={form.name} onChange={v=>change("name",v)} required/><Field label="E-mail" type="email" value={form.email} onChange={v=>change("email",v)} required/><Field label="Téléphone" value={form.phone} onChange={v=>change("phone",v)} required/><Field label="Entreprise (facultatif)" value={form.company} onChange={v=>change("company",v)}/></div><div className="border-t border-black/10 pt-5"><h2 className="font-extrabold">Livraison</h2><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="rounded-xl border p-4 text-sm"><input type="radio" checked={form.method==="home"} onChange={()=>change("method","home")}/> À domicile</label><label className="rounded-xl border p-4 text-sm"><input type="radio" checked={form.method==="relay"} onChange={()=>change("method","relay")}/> Point relais</label></div><div className="mt-4 grid gap-4 sm:grid-cols-2"><Field label="Adresse (numéro et voie)" value={form.address} onChange={v=>change("address",v)} required/><Field label="Complément d’adresse (facultatif)" value={form.address2} onChange={v=>change("address2",v)}/><Field label="Code postal" value={form.postal_code} onChange={v=>change("postal_code",v)} required/><Field label="Ville" value={form.city} onChange={v=>change("city",v)} required/><Field label="Pays" value={form.country} onChange={v=>change("country",v)} required/>{form.method==="relay"&&<div className="sm:col-span-2"><Field label="Point relais souhaité ou préférence" value={form.relay} onChange={v=>change("relay",v)} required/></div>}</div></div><div><label className="block text-sm font-bold">Précisions (facultatif)<textarea value={form.note} onChange={e=>change("note",e.target.value)} rows={3} className="mt-2 w-full rounded-xl border border-black/15 p-3 text-sm"/></label></div><div className="hidden"><label>Site web<input value={form.website} onChange={e=>change("website",e.target.value)} tabIndex={-1} autoComplete="off"/></label></div>{error&&<p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<button disabled={busy} className="vp-primary-button rounded-full bg-[#080808] px-6 py-4 text-sm font-extrabold disabled:opacity-50">{busy?"Envoi…":"Valider ma commande"}</button><p className="text-xs leading-5 text-black/45">En validant votre commande, vous recevrez par e-mail la confirmation, le montant à régler et les coordonnées bancaires de Vitrine+ pour effectuer votre virement. Les frais de port sont gratuits.</p></form></div><aside className="h-fit rounded-3xl bg-[#f7f6f2] p-6"><h2 className="font-extrabold">Récapitulatif</h2>{cart.map(x=><div key={x.product.id} className="mt-4 flex justify-between gap-3 text-sm"><span>{x.product.name} × {x.quantity}</span><b>{euro(x.product.price*x.quantity)}</b></div>)}<div className="mt-5 flex justify-between border-t border-black/10 pt-4"><b>Sous-total</b><b>{euro(subtotal)}</b></div><p className="mt-3 text-xs leading-5 text-black/50">Frais de port : gratuits. Paiement par virement bancaire : vos coordonnées bancaires et le montant à régler vous seront envoyés par e-mail après validation de la commande.</p>{settings?.shipping_note&&<p className="mt-3 text-xs text-black/45">{settings.shipping_note}</p>}</aside></div>;
}
function Field({label,value,onChange,type="text",required=false}:{label:string;value:string;onChange:(v:string)=>void;type?:string;required?:boolean}){return <label className="block text-sm font-bold">{label}<input type={type} required={required} value={value} onChange={e=>onChange(e.target.value)} className="mt-2 w-full rounded-xl border border-black/15 bg-white px-3 py-3 text-sm font-normal outline-none focus:border-[#c8a45d]"/></label>}
export function GiftCards() {
  const [amount,setAmount]=useState("50"); const [custom,setCustom]=useState(""); const [name,setName]=useState(""); const [email,setEmail]=useState(""); const [busy,setBusy]=useState(false); const [reference,setReference]=useState(""); const [error,setError]=useState("");
  async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError("");try{const r=await shopApi<{reference:string}>({action:"giftcard_order",amount:Number(custom||amount),name,email});setReference(r.reference);}catch(e){setError(e instanceof Error?e.message:"Impossible d'envoyer la demande.");}finally{setBusy(false);}}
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
 return <div className="mx-auto max-w-4xl px-6 pb-24 pt-36"><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#9a773d]">Informations contractuelles</p><h1 className="display mt-3 text-4xl font-black">Conditions générales de vente</h1><p className="mt-4 rounded-2xl bg-[#fbf8f0] p-5 text-sm leading-6 text-black/65">Projet de CGV à compléter et à faire valider avant toute ouverture commerciale. Les coordonnées légales du vendeur, les frais et délais de livraison, les garanties applicables et les modalités de médiation doivent être renseignés.</p>
 {[
 ["1. Identité du vendeur","La boutique est exploitée par Vitrine+. Raison sociale, statut juridique, adresse du siège, numéro SIREN/SIRET, coordonnées de contact et numéro de TVA le cas échéant : à compléter dans les mentions légales."],
 ["2. Champ d’application","Les présentes conditions encadrent les demandes et ventes de produits proposés sur la boutique Vitrine+, à destination des consommateurs et des professionnels en France. Les conditions particulières acceptées lors de la commande prévalent pour les éléments qu’elles précisent."],
 ["3. Produits et disponibilité","Les fiches produits décrivent les caractéristiques essentielles connues. Les produits sont approvisionnés à la commande, sans stock permanent annoncé. Toute commande est soumise à confirmation de disponibilité, de prix final et de délai avant acceptation définitive."],
 ["4. Prix et commande","Les prix affichés sont indiqués en euros. Les frais de livraison peuvent dépendre du produit, de l’adresse et du mode de livraison ; ils sont communiqués avant validation définitive. L’envoi du formulaire constitue une demande de commande et non une confirmation de vente."],
 ["5. Paiement","Le règlement est prévu par virement bancaire après confirmation écrite du montant total et des coordonnées de paiement. Aucun débit n’est effectué lors de l’envoi d’une demande. La commande est mise en préparation après réception et vérification du paiement."],
 ["6. Livraison","La livraison est proposée en France métropolitaine, à domicile ou en point relais selon l’éligibilité du produit et du transporteur. Le délai estimatif, le transporteur, les frais et les modalités sont confirmés avant conclusion de la vente. Les délais légaux applicables restent réservés."],
 ["7. Rétractation et retours","Pour les consommateurs, le droit légal de rétractation de 14 jours s’applique aux ventes à distance lorsque la loi le prévoit, sous réserve des exceptions légales. Les modalités d’exercice, l’adresse de retour et les éventuels frais de retour doivent être communiqués sur le support de vente. Les garanties légales de conformité et contre les vices cachés restent applicables."],
 ["8. Bons cadeaux numériques","Les bons cadeaux ont une validité de 6 mois à compter de leur émission et un montant minimum de 25 €. Ils sont délivrés sous format numérique après validation du paiement. Les conditions d’utilisation, le solde, le fractionnement et le régime de rétractation doivent être précisés dans la version finale des CGV."],
 ["9. Réclamations et médiation","Toute réclamation peut être adressée à contact@vitrineplus.fr. Les coordonnées du médiateur de la consommation compétent doivent être ajoutées avant toute vente à des consommateurs."],
 ["10. Données personnelles","Les données collectées sont utilisées pour traiter les demandes, commandes, livraisons, paiements et réclamations. La politique de confidentialité doit détailler les bases légales, durées de conservation, destinataires, droits des personnes et modalités de contact."],
 ["11. Droit applicable","Les présentes conditions sont soumises au droit français, sans priver le consommateur des dispositions impératives qui lui sont applicables."]
 ].map(([h,t])=><section key={h} className="mt-8"><h2 className="text-lg font-extrabold">{h}</h2><p className="mt-2 text-sm leading-7 text-black/60">{t}</p></section>)}
 </div>;
}
