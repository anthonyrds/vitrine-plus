import { Menu, X, ArrowUpRight } from "lucide-react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import Logo from "./Logo";
import VisitorAnalytics from "./VisitorAnalytics";

const nav: [string, string][] = [
  ["/boutique", "Boutique"],
  ["/creation-site-internet", "Création de site"],
  ["/services", "Services"],
  ["vitrineplus.fr/journal", "Le Journal"],
  ["/solutions", "Nos Tarifs"],
  ["/a-propos", "À propos"],
];

export default function Layout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  // Ferme le menu à chaque navigation et remonte en haut de page.
  useEffect(() => {
    setOpen(false);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [location.pathname]);

  // Empêche le fond de défiler lorsque le panneau mobile est ouvert.
  // La touche Échap permet également de fermer le panneau.
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div className="min-h-screen bg-white text-[#080808]">
      <header className="fixed inset-x-0 top-0 z-50 px-4 pt-4 sm:px-6 lg:px-8">
        <div
          className="mx-auto flex max-w-7xl items-center justify-between rounded-full border border-black/10 bg-white/95 px-4 py-2.5 shadow-[0_10px_40px_rgba(0,0,0,.06)] sm:px-5 lg:bg-white/85 lg:backdrop-blur-xl"
        >
          <Logo />

          {/* Navigation ordinateur : conservée dans son format horizontal. */}
          <nav
            aria-label="Navigation principale"
            className="hidden items-center gap-7 text-sm font-semibold text-black/55 lg:flex"
          >
            {nav.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-2 transition ${
                    to === "/journal"
                      ? isActive
                        ? "font-bold text-[#080808]"
                        : "font-bold text-[#b08d4f] hover:text-[#080808]"
                      : isActive
                        ? "text-black"
                        : "hover:text-black"
                  }`
                }
              >
                <span>{label}</span>
                {to === "/journal" && (
                  <span className="rounded-full bg-[#c8a45d]/15 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#9a773d]">
                    Nouveau
                  </span>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            <Link
              to="/audit"
              className="focus-ring rounded-full px-4 py-3 text-sm font-bold text-black/60 transition hover:text-black"
            >
              Audit gratuit
            </Link>
            <Link
              to="/rendez-vous"
              className="focus-ring rounded-full bg-[#080808] px-5 py-3 text-sm font-bold !text-white transition hover:bg-[#c8a45d] hover:!text-[#080808]"
            >
              Prendre rendez-vous
            </Link>
          </div>

          {/* Bouton mobile : le panneau latéral s'ouvre depuis la droite. */}
          <button
            type="button"
            className="focus-ring inline-flex h-10 w-10 items-center justify-center rounded-full text-[#080808] transition hover:bg-black/5 lg:hidden"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
          >
            {open ? <X size={22} strokeWidth={1.8} /> : <Menu size={22} strokeWidth={1.8} />}
          </button>
        </div>
      </header>

      {/* Panneau latéral mobile. Couleurs explicites pour éviter l'héritage
          de styles qui peut rendre les liens blancs sur fond blanc sur iOS. */}
      {open && (
        <div className="lg:hidden">
          <button
            type="button"
            aria-label="Fermer le menu"
            className="fixed inset-0 z-[60] cursor-default bg-black/40"
            onClick={() => setOpen(false)}
          />

          <aside
            id="mobile-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="Menu de navigation"
            className="fixed inset-y-0 right-0 z-[70] flex h-screen h-[100dvh] w-[min(88vw,390px)] flex-col overflow-y-auto overscroll-contain border-l border-black/10 bg-white text-[#080808] shadow-[-20px_0_60px_rgba(0,0,0,0.18)]"
          >
            <div className="flex items-center justify-between border-b border-black/10 px-6 pb-5 pt-7">
              <Logo />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fermer le menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-black/10 bg-white text-[#080808] transition hover:bg-black/5"
              >
                <X size={20} strokeWidth={1.8} />
              </button>
            </div>

            <nav aria-label="Navigation mobile" className="flex-1 px-4 py-6">
              <p className="px-4 pb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-black/40">
                Navigation
              </p>
              <div className="grid gap-1">
                {nav.map(([to, label]) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-12 items-center justify-between rounded-xl px-4 py-3 text-[15px] font-semibold !text-[#080808] transition ${
                        isActive ? "bg-black/[0.06]" : "hover:bg-black/[0.04] active:bg-black/[0.07]"
                      } ${to === "/journal" ? "!text-[#9a773d]" : ""}`
                    }
                  >
                    <span>{label}</span>
                    {to === "/journal" && (
                      <span className="rounded-full bg-[#c8a45d]/15 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#9a773d]">
                        Nouveau
                      </span>
                    )}
                  </NavLink>
                ))}
              </div>

              <div className="my-6 border-t border-black/10" />
              <p className="px-4 pb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-black/40">
                Nos expertises
              </p>
              <div className="grid gap-1">
                <Link
                  to="/services/web"
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-4 py-3 text-sm font-medium !text-[#080808] transition hover:bg-black/[0.04]"
                >
                  Conception & refonte web
                </Link>
                <Link
                  to="/services/maintenance"
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-4 py-3 text-sm font-medium !text-[#080808] transition hover:bg-black/[0.04]"
                >
                  Maintenance de site
                </Link>
              </div>
            </nav>

            <div className="grid gap-3 border-t border-black/10 bg-[#fafaf9] p-5">
              <Link
                to="/audit"
                onClick={() => setOpen(false)}
                className="flex min-h-12 items-center justify-center rounded-full border border-black/15 bg-white px-5 py-3 text-sm font-bold !text-[#080808] transition hover:bg-black/[0.04]"
              >
                Audit gratuit
                <ArrowUpRight size={16} className="ml-2" />
              </Link>
              <Link
                to="/rendez-vous"
                onClick={() => setOpen(false)}
                className="flex min-h-12 items-center justify-center rounded-full bg-[#080808] px-5 py-3 text-sm font-bold !text-white transition hover:bg-[#c8a45d] hover:!text-[#080808]"
              >
                Prendre rendez-vous
                <ArrowUpRight size={16} className="ml-2" />
              </Link>
              <p className="pt-1 text-center text-[10px] font-medium tracking-wide text-black/35">
                Vitrine+ · Votre entreprise. En mieux.
              </p>
            </div>
          </aside>
        </div>
      )}

      <VisitorAnalytics />
      <main style={{ transform: "translateZ(0)" }}>
        <Outlet />
      </main>

      <footer className="border-t border-black/10 bg-white px-6 py-14 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-12 md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-5 max-w-md text-sm leading-7 text-black/50">
              Vitrine+ accompagne les entreprises dans leur transformation
              digitale : stratégie, création de sites internet, visibilité,
              SEO, acquisition, identité, automatisation et IA.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/audit" className="rounded-full border border-black/10 px-4 py-2 text-xs font-bold">
                Audit gratuit
              </Link>
              <Link to="/rendez-vous" className="rounded-full bg-[#080808] px-4 py-2 text-xs font-bold !text-white">
                Prendre rendez-vous
              </Link>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-black/35">Vitrine+</p>
            <div className="mt-5 grid gap-3 text-sm font-semibold text-black/60">
              <Link to="/boutique">Boutique Vitrine+</Link>
              <Link to="/journal">Le Journal Vitrine+</Link>
              <Link to="/abonnements">Abonnements Vitrine+</Link>
              <Link to="/bons-cadeaux">Bons cadeaux</Link>
              <Link to="/suivi-commande">Suivre ma commande</Link>
              <Link to="/creation-site-internet">Création de site internet</Link>
              <Link to="/services/web">Conception & refonte web</Link>
              <Link to="/services/seo">SEO & référencement naturel</Link>
              <Link to="/services/maintenance">Maintenance de site internet</Link>
              <Link to="/audit">Audit digital gratuit</Link>
              <Link to="/realisations">Réalisations</Link>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-black/35">Projet</p>
            <div className="mt-5 grid gap-3 text-sm font-semibold text-black/60">
              <Link to="/services">Tous nos services</Link>
              <Link to="/solutions">Nos solutions</Link>
              <Link to="/a-propos">À propos de Vitrine+</Link>
              <Link to="/rendez-vous">Prendre rendez-vous</Link>
              <Link to="/contact">Nous contacter</Link>
              <Link to="/boutique">Boutique</Link>
              <Link to="/conditions-generales-de-vente">Conditions générales de vente</Link>
              <Link to="/mentions-legales">Mentions légales</Link>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-14 flex max-w-7xl flex-col gap-3 border-t border-black/10 pt-6 text-xs text-black/35 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} Vitrine+. Tous droits réservés.</span>
          <span>Votre entreprise. En mieux.</span>
        </div>
      </footer>
    </div>
  );
}
