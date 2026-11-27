
import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  Copy,
  Edit3,
  Eye,
  Image as ImageIcon,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Tag,
  X,
} from "lucide-react";

type ProductStatus = "draft" | "published" | "unavailable" | "archived";

type Product = {
  id: string;
  name: string;
  brand: string;
  sku: string;
  category: string;
  subcategory: string;
  shortDescription: string;
  description: string;
  specifications: string;
  imageUrl: string;
  purchasePrice: number;
  sourcingCost: number;
  shippingCost: number;
  salePrice: number;
  supplier: string;
  supplierUrl: string;
  leadTime: string;
  weight: string;
  warranty: string;
  variations: string;
  seoTitle: string;
  seoDescription: string;
  slug: string;
  status: ProductStatus;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
};

type ProductForm = Omit<
  Product,
  "id" | "createdAt" | "updatedAt"
>;

const STORAGE_KEY = "vitrineplus_products_v1";

const categories = [
  "V+ Photo & Vidéo",
  "V+ E-commerce",
  "V+ Commerce",
  "V+ Immersive",
];

const emptyForm: ProductForm = {
  name: "",
  brand: "",
  sku: "",
  category: categories[0],
  subcategory: "",
  shortDescription: "",
  description: "",
  specifications: "",
  imageUrl: "",
  purchasePrice: 0,
  sourcingCost: 0,
  shippingCost: 0,
  salePrice: 0,
  supplier: "",
  supplierUrl: "",
  leadTime: "",
  weight: "",
  warranty: "",
  variations: "",
  seoTitle: "",
  seoDescription: "",
  slug: "",
  status: "draft",
  featured: false,
};

const statusLabels: Record<ProductStatus, string> = {
  draft: "Brouillon",
  published: "Publié",
  unavailable: "Indisponible",
  archived: "Archivé",
};

const statusStyles: Record<ProductStatus, string> = {
  draft: "bg-amber-50 text-amber-700",
  published: "bg-emerald-50 text-emerald-700",
  unavailable: "bg-red-50 text-red-700",
  archived: "bg-gray-100 text-gray-500",
};

function formatPrice(value: number) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(Number(value) || 0);
}

function makeSlug(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function readProducts(): Product[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Product[]) : [];
  } catch {
    return [];
  }
}

type ApiResponse<T = unknown> = {
  success: boolean;
  message?: string;
  products?: T;
  product?: Product;
};

async function productApi<T extends ApiResponse = ApiResponse>(
  payload?: Record<string, unknown>,
): Promise<T> {
  const response = await fetch(
    payload
      ? "/crm-api.php"
      : `/crm-api.php?resource=products&ts=${Date.now()}`,
    {
      method: payload ? "POST" : "GET",
      headers: payload
        ? { "Content-Type": "application/json" }
        : undefined,
      credentials: "same-origin",
      cache: "no-store",
      body: payload ? JSON.stringify(payload) : undefined,
    },
  );

  if (response.status === 401) {
    window.location.href = "/grand-plus-admin.php";
    throw new Error("Session administrateur expirée. Reconnecte-toi.");
  }

  const json = (await response.json()) as T;

  if (!response.ok || !json.success) {
    throw new Error(json.message || "Une erreur est survenue lors de la requête.");
  }

  return json;
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  required = false,
  min,
  step,
  help,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
  min?: string;
  step?: string;
  help?: string;
}) {
  return (
    <label className="grid gap-2">
      <span className="text-xs font-bold text-black/65">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        min={min}
        step={step}
        className="w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm text-[#080808] outline-none transition focus:border-[#c8a45d] focus:ring-2 focus:ring-[#c8a45d]/15"
      />
      {help && <span className="text-[11px] text-black/40">{help}</span>}
    </label>
  );
}

function TextAreaField({
  label,
  value,
  onChange,
  placeholder,
  rows = 4,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <label className="grid gap-2">
      <span className="text-xs font-bold text-black/65">{label}</span>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="w-full resize-y rounded-xl border border-black/10 bg-white px-4 py-3 text-sm text-[#080808] outline-none transition focus:border-[#c8a45d] focus:ring-2 focus:ring-[#c8a45d]/15"
      />
    </label>
  );
}

export default function ProductManagement() {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [activeTab, setActiveTab] = useState("general");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [legacyProducts, setLegacyProducts] = useState<Product[]>([]);

  async function loadProducts(showLoader = true) {
    if (showLoader) setLoading(true);

    try {
      const json = await productApi<ApiResponse<Product[]>>();
      const serverProducts = Array.isArray(json.products)
        ? json.products
        : [];

      setProducts(serverProducts);

      // Les anciens produits du navigateur sont conservés jusqu'à leur import explicite.
      const localProducts = readProducts();
      setLegacyProducts(localProducts);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Impossible de charger le catalogue serveur.",
      );
    } finally {
      if (showLoader) setLoading(false);
    }
  }

  useEffect(() => {
    void loadProducts();
  }, []);

  const counts = useMemo(
    () => ({
      all: products.filter((p) => p.status !== "archived").length,
      published: products.filter((p) => p.status === "published").length,
      draft: products.filter((p) => p.status === "draft").length,
      unavailable: products.filter((p) => p.status === "unavailable").length,
      archived: products.filter((p) => p.status === "archived").length,
    }),
    [products],
  );

  const filteredProducts = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return products.filter((product) => {
      const matchesQuery =
        !normalized ||
        [
          product.name,
          product.brand,
          product.sku,
          product.category,
          product.supplier,
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalized);

      const matchesStatus =
        statusFilter === "all" || product.status === statusFilter;

      const matchesCategory =
        categoryFilter === "all" || product.category === categoryFilter;

      return matchesQuery && matchesStatus && matchesCategory;
    });
  }, [products, query, statusFilter, categoryFilter]);

  const estimatedMargin =
    Number(form.salePrice) -
    Number(form.purchasePrice) -
    Number(form.sourcingCost) -
    Number(form.shippingCost);

  function updateForm<K extends keyof ProductForm>(
    key: K,
    value: ProductForm[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function openNewProduct() {
    setEditingId(null);
    setForm(emptyForm);
    setActiveTab("general");
    setShowForm(true);
  }

  function openEditProduct(product: Product) {
    const { id, createdAt, updatedAt, ...productForm } = product;
    setEditingId(id);
    setForm(productForm);
    setActiveTab("general");
    setShowForm(true);
  }

  async function saveProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form.name.trim() || !form.sku.trim()) {
      setNotice("Le nom et la référence SKU sont obligatoires.");
      return;
    }

    setSaving(true);

    try {
      if (editingId) {
        const existing = products.find((product) => product.id === editingId);

        await productApi({
          action: "update_product",
          id: editingId,
          ...form,
        });

        if (existing && existing.status !== form.status) {
          await productApi({
            action: "set_product_status",
            id: editingId,
            status: form.status,
          });
        }

        setNotice("Produit mis à jour sur le serveur.");
      } else {
        const created = await productApi<ApiResponse>({
          action: "create_product",
          ...form,
        });

        const createdId = created.product?.id;
        if (createdId && form.status !== "draft") {
          await productApi({
            action: "set_product_status",
            id: createdId,
            status: form.status,
          });
        }

        setNotice("Produit créé sur le serveur.");
      }

      await loadProducts(false);
      setShowForm(false);
      setEditingId(null);
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Impossible d'enregistrer le produit.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(product: Product, status: ProductStatus) {
    setSaving(true);
    try {
      await productApi({
        action: "set_product_status",
        id: product.id,
        status,
      });
      await loadProducts(false);
      setNotice(`Statut modifié : ${statusLabels[status]}.`);
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Impossible de modifier le statut.",
      );
    } finally {
      setSaving(false);
    }
  }

  function archiveProduct(product: Product) {
    if (!window.confirm(`Archiver « ${product.name} » ?`)) return;
    void changeStatus(product, "archived");
  }

  async function duplicateProduct(product: Product) {
    setSaving(true);
    try {
      const fields: Record<string, unknown> = { ...product };
      delete fields.id;
      delete fields.createdAt;
      delete fields.updatedAt;
      delete fields.status;
      await productApi({
        action: "create_product",
        ...fields,
        status: "draft",
        featured: false,
        name: `${product.name} (copie)`,
        sku: `${product.sku}-COPIE`,
        slug: makeSlug(`${product.name}-copie`),
      });
      await loadProducts(false);
      setNotice("Copie créée en brouillon sur le serveur.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Impossible de dupliquer le produit.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function importLegacyProducts() {
    if (legacyProducts.length === 0) return;

    if (
      !window.confirm(
        `Importer ${legacyProducts.length} ancien(s) produit(s) du navigateur vers le serveur ?`,
      )
    ) {
      return;
    }

    setSaving(true);
    let remaining = [...legacyProducts];

    try {
      while (remaining.length > 0) {
        const legacy = remaining[0];
        const fields: Record<string, unknown> = { ...legacy };
        delete fields.id;
        delete fields.createdAt;
        delete fields.updatedAt;
        delete fields.status;
        const created = await productApi<ApiResponse>({
          action: "create_product",
          ...fields,
        });

        const createdId = created.product?.id;
        const legacyStatus: ProductStatus = legacy.status || "draft";

        if (createdId && legacyStatus !== "draft") {
          await productApi({
            action: "set_product_status",
            id: createdId,
            status: legacyStatus,
          });
        }

        remaining = remaining.slice(1);
        setLegacyProducts(remaining);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
      }

      await loadProducts(false);
      setNotice("Tous les anciens produits ont été importés sur le serveur.");
    } catch (error) {
      setLegacyProducts(remaining);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
      setNotice(
        error instanceof Error
          ? `Import interrompu : ${error.message}. Les produits restants sont conservés dans ce navigateur.`
          : "Import interrompu. Les produits restants sont conservés dans ce navigateur.",
      );
      await loadProducts(false);
    } finally {
      setSaving(false);
    }
  }

  const tabs = [
    ["general", "Général"],
    ["content", "Descriptions"],
    ["media", "Images"],
    ["pricing", "Prix & marges"],
    ["supplier", "Fournisseur"],
    ["options", "Variantes"],
    ["seo", "SEO"],
    ["publication", "Publication"],
  ];

  return (
    <div className="grid gap-7">
      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#a88745]">
            Vitrine+ / Boutique
          </div>
          <h1 className="mt-2 text-4xl font-black tracking-[-0.05em] text-[#080808]">
            Produits
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-black/45">
            Gérez votre catalogue, vos prix, vos fournisseurs et la publication
            de vos produits.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewProduct}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#080808] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#292929]"
        >
          <Plus size={17} />
          Ajouter un produit
        </button>
      </div>

      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs leading-5 text-emerald-900">
        <strong>Catalogue connecté :</strong> les produits affichés sont désormais
        chargés et enregistrés sur le serveur Vitrine+.
      </div>

      {legacyProducts.length > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center">
          <p className="text-xs leading-5 text-amber-900">
            <strong>{legacyProducts.length} ancien(s) produit(s)</strong> sont encore
            enregistrés dans ce navigateur et ne figurent pas sur le serveur.
          </p>
          <button
            type="button"
            disabled={saving}
            onClick={() => void importLegacyProducts()}
            className="shrink-0 rounded-full bg-[#080808] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"
          >
            {saving ? "Import en cours..." : "Importer les anciens produits"}
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        {[
          ["Total actifs", counts.all, Package],
          ["Publiés", counts.published, ShoppingBag],
          ["Brouillons", counts.draft, Edit3],
          ["Indisponibles", counts.unavailable, Eye],
          ["Archivés", counts.archived, Archive],
        ].map(([label, value, Icon]) => {
          const MetricIcon = Icon as typeof Package;
          return (
            <div
              key={String(label)}
              className="rounded-2xl border border-black/10 bg-white p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-black/45">
                  {String(label)}
                </span>
                <MetricIcon size={17} className="text-[#b08d4c]" />
              </div>
              <div className="mt-3 text-3xl font-black tracking-tight">
                {Number(value)}
              </div>
            </div>
          );
        })}
      </div>

      {!showForm ? (
        <>
          <div className="rounded-[26px] border border-black/10 bg-white p-4 sm:p-5">
            <div className="grid gap-3 lg:grid-cols-[1fr_220px_220px]">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-black/35"
                />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Rechercher un nom, SKU, marque, fournisseur..."
                  className="w-full rounded-xl border border-black/10 bg-[#fafaf9] py-3 pl-11 pr-4 text-sm outline-none focus:border-[#c8a45d]"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="rounded-xl border border-black/10 bg-[#fafaf9] px-4 py-3 text-sm outline-none focus:border-[#c8a45d]"
              >
                <option value="all">Tous les statuts</option>
                <option value="draft">Brouillons</option>
                <option value="published">Publiés</option>
                <option value="unavailable">Indisponibles</option>
                <option value="archived">Archivés</option>
              </select>

              <select
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
                className="rounded-xl border border-black/10 bg-[#fafaf9] px-4 py-3 text-sm outline-none focus:border-[#c8a45d]"
              >
                <option value="all">Toutes les catégories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-hidden rounded-[26px] border border-black/10 bg-white">
            <div className="flex items-center justify-between border-b border-black/5 px-5 py-4">
              <div>
                <h2 className="font-extrabold">Catalogue</h2>
                <p className="mt-1 text-xs text-black/40">
                  {filteredProducts.length} produit(s) affiché(s)
                </p>
              </div>
              <Tag size={18} className="text-[#b08d4c]" />
            </div>

            {loading ? (
              <div className="px-5 py-16 text-center text-sm text-black/45">
                Chargement du catalogue depuis le serveur...
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="flex flex-col items-center px-5 py-16 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f5f5f3]">
                  <Package size={25} className="text-black/35" />
                </div>
                <h3 className="mt-4 font-bold">Aucun produit trouvé</h3>
                <p className="mt-2 max-w-sm text-sm text-black/40">
                  Ajoutez votre premier produit ou modifiez les filtres de
                  recherche.
                </p>
                <button
                  type="button"
                  onClick={openNewProduct}
                  className="mt-5 rounded-full bg-[#080808] px-5 py-3 text-sm font-bold text-white"
                >
                  Ajouter un produit
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left">
                  <thead className="bg-[#fafaf9] text-[10px] uppercase tracking-wider text-black/40">
                    <tr>
                      <th className="px-5 py-4">Produit</th>
                      <th className="px-5 py-4">Référence</th>
                      <th className="px-5 py-4">Catégorie</th>
                      <th className="px-5 py-4">Achat TTC</th>
                      <th className="px-5 py-4">Vente</th>
                      <th className="px-5 py-4">Marge brute estimée</th>
                      <th className="px-5 py-4">Statut</th>
                      <th className="px-5 py-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map((product) => {
                      const margin =
                        product.salePrice -
                        product.purchasePrice -
                        product.sourcingCost -
                        product.shippingCost;

                      return (
                        <tr
                          key={product.id}
                          className="border-t border-black/5 align-middle hover:bg-[#fafaf9]"
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#f3f3f1]">
                                {product.imageUrl ? (
                                  <img
                                    src={product.imageUrl}
                                    alt={product.name}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <ImageIcon
                                    size={19}
                                    className="text-black/25"
                                  />
                                )}
                              </div>
                              <div>
                                <div className="max-w-[220px] truncate text-sm font-bold">
                                  {product.name}
                                </div>
                                <div className="mt-1 text-xs text-black/40">
                                  {product.brand || "Marque non renseignée"}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-xs font-semibold text-black/60">
                            {product.sku}
                          </td>
                          <td className="px-5 py-4 text-xs text-black/55">
                            {product.category}
                          </td>
                          <td className="px-5 py-4 text-sm">
                            {formatPrice(product.purchasePrice)}
                          </td>
                          <td className="px-5 py-4 text-sm font-bold">
                            {formatPrice(product.salePrice)}
                          </td>
                          <td
                            className={`px-5 py-4 text-sm font-bold ${
                              margin >= 0 ? "text-emerald-700" : "text-red-600"
                            }`}
                          >
                            {formatPrice(margin)}
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`rounded-full px-3 py-1.5 text-[10px] font-bold ${statusStyles[product.status]}`}
                            >
                              {statusLabels[product.status]}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                title="Modifier"
                                onClick={() => openEditProduct(product)}
                                className="rounded-lg p-2 text-black/55 hover:bg-black/5 hover:text-black"
                              >
                                <Edit3 size={15} />
                              </button>
                              <button
                                type="button"
                                title="Dupliquer"
                                disabled={saving}
                                onClick={() => void duplicateProduct(product)}
                                className="rounded-lg p-2 text-black/55 hover:bg-black/5 hover:text-black disabled:opacity-50"
                              >
                                <Copy size={15} />
                              </button>
                              {product.status !== "archived" ? (
                                <button
                                  type="button"
                                  title="Archiver"
                                  disabled={saving}
                                  onClick={() => archiveProduct(product)}
                                  className="rounded-lg p-2 text-black/55 hover:bg-amber-50 hover:text-amber-700 disabled:opacity-50"
                                >
                                  <Archive size={15} />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  title="Restaurer en brouillon"
                                  disabled={saving}
                                  onClick={() => void changeStatus(product, "draft")}
                                  className="rounded-lg p-2 text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                                >
                                  <Eye size={15} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <form
          onSubmit={saveProduct}
          className="grid gap-5"
        >
          <div className="flex flex-col justify-between gap-3 rounded-[24px] border border-black/10 bg-white p-5 sm:flex-row sm:items-center">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a88745]">
                Catalogue / {editingId ? "Modification" : "Nouveau produit"}
              </div>
              <h2 className="mt-2 text-2xl font-black">
                {editingId ? "Modifier le produit" : "Créer un produit"}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-black/10 px-4 py-2 text-sm font-bold hover:bg-black/5"
            >
              <X size={16} />
              Fermer
            </button>
          </div>

          <div className="flex gap-2 overflow-x-auto rounded-2xl border border-black/10 bg-white p-2">
            {tabs.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`shrink-0 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                  activeTab === key
                    ? "bg-[#080808] text-white"
                    : "text-black/50 hover:bg-black/5"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="rounded-[24px] border border-black/10 bg-white p-5 sm:p-7">
            {activeTab === "general" && (
              <div className="grid gap-5 md:grid-cols-2">
                <Field
                  label="Nom du produit *"
                  value={form.name}
                  onChange={(v) => {
                    updateForm("name", v);
                    if (!editingId) updateForm("slug", makeSlug(v));
                  }}
                  required
                  placeholder="Ex. Godox SL100D"
                />
                <Field
                  label="Marque"
                  value={form.brand}
                  onChange={(v) => updateForm("brand", v)}
                  placeholder="Ex. Godox"
                />
                <Field
                  label="Référence SKU *"
                  value={form.sku}
                  onChange={(v) => updateForm("sku", v)}
                  required
                  placeholder="Ex. GOD-SL100D"
                />
                <Field
                  label="Sous-catégorie"
                  value={form.subcategory}
                  onChange={(v) => updateForm("subcategory", v)}
                  placeholder="Ex. Éclairage LED"
                />
                <label className="grid gap-2 md:col-span-2">
                  <span className="text-xs font-bold text-black/65">Catégorie</span>
                  <select
                    value={form.category}
                    onChange={(event) => updateForm("category", event.target.value)}
                    className="rounded-xl border border-black/10 bg-white px-4 py-3 text-sm outline-none focus:border-[#c8a45d]"
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            {activeTab === "content" && (
              <div className="grid gap-5">
                <TextAreaField
                  label="Description courte"
                  value={form.shortDescription}
                  onChange={(v) => updateForm("shortDescription", v)}
                  rows={2}
                  placeholder="Résumé affiché dans les listes de produits."
                />
                <TextAreaField
                  label="Description complète"
                  value={form.description}
                  onChange={(v) => updateForm("description", v)}
                  rows={7}
                  placeholder="Présentez le produit, ses usages et ses avantages."
                />
                <TextAreaField
                  label="Caractéristiques techniques"
                  value={form.specifications}
                  onChange={(v) => updateForm("specifications", v)}
                  rows={6}
                  placeholder={"Puissance : ...\nConnectique : ...\nDimensions : ..."}
                />
              </div>
            )}

            {activeTab === "media" && (
              <div className="grid gap-5">
                <Field
                  label="URL de l'image principale"
                  value={form.imageUrl}
                  onChange={(v) => updateForm("imageUrl", v)}
                  placeholder="https://..."
                  help="Utilise uniquement une image dont tu possèdes les droits ou une autorisation d'utilisation."
                />
                {form.imageUrl && (
                  <div className="max-w-xs overflow-hidden rounded-2xl border border-black/10 bg-[#f5f5f3]">
                    <img
                      src={form.imageUrl}
                      alt={form.name || "Aperçu du produit"}
                      className="aspect-square w-full object-contain"
                      onError={(event) => {
                        event.currentTarget.style.display = "none";
                      }}
                    />
                  </div>
                )}
                <p className="text-xs leading-5 text-black/45">
                  La gestion de plusieurs photos, de leur ordre d'affichage et
                  de leur téléversement sur le serveur sera raccordée dans
                  l'étape dédiée aux médias.
                </p>
              </div>
            )}

            {activeTab === "pricing" && (
              <div className="grid gap-5 md:grid-cols-2">
                <Field
                  label="Prix d'achat fournisseur TTC (€)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.purchasePrice}
                  onChange={(v) => updateForm("purchasePrice", Number(v))}
                />
                <Field
                  label="Frais d'approvisionnement (€)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.sourcingCost}
                  onChange={(v) => updateForm("sourcingCost", Number(v))}
                />
                <Field
                  label="Coût d'expédition estimé (€)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.shippingCost}
                  onChange={(v) => updateForm("shippingCost", Number(v))}
                />
                <Field
                  label="Prix de vente client (€)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.salePrice}
                  onChange={(v) => updateForm("salePrice", Number(v))}
                />
                <div className="rounded-2xl bg-[#f5f5f3] p-5 md:col-span-2">
                  <div className="text-xs font-bold text-black/45">
                    Marge brute estimée avant cotisations, frais de paiement,
                    retours et autres charges
                  </div>
                  <div
                    className={`mt-2 text-3xl font-black ${
                      estimatedMargin >= 0 ? "text-emerald-700" : "text-red-600"
                    }`}
                  >
                    {formatPrice(estimatedMargin)}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "supplier" && (
              <div className="grid gap-5 md:grid-cols-2">
                <Field
                  label="Fournisseur"
                  value={form.supplier}
                  onChange={(v) => updateForm("supplier", v)}
                  placeholder="Nom de l'enseigne"
                />
                <Field
                  label="Lien de la fiche fournisseur"
                  value={form.supplierUrl}
                  onChange={(v) => updateForm("supplierUrl", v)}
                  placeholder="https://..."
                />
                <Field
                  label="Délai d'approvisionnement"
                  value={form.leadTime}
                  onChange={(v) => updateForm("leadTime", v)}
                  placeholder="Ex. 3 à 5 jours ouvrés"
                />
                <Field
                  label="Garantie annoncée"
                  value={form.warranty}
                  onChange={(v) => updateForm("warranty", v)}
                  placeholder="Ex. Garantie fabricant 2 ans"
                />
                <Field
                  label="Poids du produit"
                  value={form.weight}
                  onChange={(v) => updateForm("weight", v)}
                  placeholder="Ex. 1,2 kg"
                />
              </div>
            )}

            {activeTab === "options" && (
              <div className="grid gap-5">
                <TextAreaField
                  label="Variantes du produit"
                  value={form.variations}
                  onChange={(v) => updateForm("variations", v)}
                  rows={7}
                  placeholder={"Une variante par ligne.\nEx. Noir - SKU-001\nBlanc - SKU-002"}
                />
                <p className="text-xs text-black/40">
                  Pour cette première version, les variantes sont enregistrées
                  sous forme de texte. Le stock, les SKU et les prix propres à
                  chaque variante seront structurés dans la base de données.
                </p>
              </div>
            )}

            {activeTab === "seo" && (
              <div className="grid gap-5">
                <Field
                  label="Slug URL"
                  value={form.slug}
                  onChange={(v) => updateForm("slug", makeSlug(v))}
                  placeholder="nom-du-produit"
                />
                <Field
                  label="Titre SEO"
                  value={form.seoTitle}
                  onChange={(v) => updateForm("seoTitle", v)}
                  placeholder="Titre affiché dans les moteurs de recherche"
                />
                <TextAreaField
                  label="Méta-description"
                  value={form.seoDescription}
                  onChange={(v) => updateForm("seoDescription", v)}
                  rows={3}
                  placeholder="Description courte pour les moteurs de recherche."
                />
              </div>
            )}

            {activeTab === "publication" && (
              <div className="grid gap-5">
                <label className="grid gap-2">
                  <span className="text-xs font-bold text-black/65">Statut du produit</span>
                  <select
                    value={form.status}
                    onChange={(event) =>
                      updateForm("status", event.target.value as ProductStatus)
                    }
                    className="rounded-xl border border-black/10 bg-white px-4 py-3 text-sm outline-none focus:border-[#c8a45d]"
                  >
                    <option value="draft">Brouillon — non visible</option>
                    <option value="published">Publié — visible</option>
                    <option value="unavailable">Indisponible — visible, non achetable</option>
                    <option value="archived">Archivé — retiré de la boutique</option>
                  </select>
                </label>
                <label className="flex items-center gap-3 rounded-xl border border-black/10 p-4">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(event) => updateForm("featured", event.target.checked)}
                    className="h-4 w-4 accent-[#c8a45d]"
                  />
                  <span>
                    <span className="block text-sm font-bold">Mettre en avant</span>
                    <span className="mt-1 block text-xs text-black/40">
                      Le produit pourra être proposé dans une sélection de la boutique.
                    </span>
                  </span>
                </label>
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse justify-between gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-full border border-black/10 bg-white px-5 py-3 text-sm font-bold"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-[#080808] px-7 py-3 text-sm font-bold text-white transition hover:bg-[#292929] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving
                ? "Enregistrement..."
                : editingId
                  ? "Enregistrer les modifications"
                  : "Créer le produit"}
            </button>
          </div>
        </form>
      )}

      {notice && (
        <div className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-2xl bg-[#080808] px-5 py-4 text-sm font-semibold text-white shadow-xl">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="text-white/60 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
