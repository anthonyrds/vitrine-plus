import { Menu, X } from "lucide-react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import Logo from "./Logo";
import { useOctobreRoseActive } from "../lib/seasonalPromo";

const nav: [string, string][] = [
  ["/boutique", "Boutique"],
  ["/creation-site-internet", "Création de site"],
  ["/services", "Services"],
  ["/le-grand-plus", "Le Grand +"],
  ["/services/seo", "SEO"],
  ["/solutions", "Nos Tarifs"],
  ["/a-propos", "À propos"],
];

export default function Layout() {
  const [open, setOpen] = useState(false);
  const octoberRoseActive = useOctobreRoseActive();
  const location = useLocation();

  useEffect(() => {
    setOpen(false);

    window.scrollTo({
      top: 0,
      behavior: "instant" as ScrollBehavior,
    });
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-white text-[#080808]">
      <header className="fixed inset-x-0 top-0 z-50 px-4 pt-4 sm:px-6 lg:px-8">
        <div
          className="
            mx-auto flex max-w-7xl items-center justify-between
            rounded-full border border-black/10
            bg-white/95
            px-4 py-2.5
            shadow-[0_10px_40px_rgba(0,0,0,.06)]
            sm:px-5
            lg:bg-white/85
            backdrop-blur-none lg:backdrop-blur-xl
          "
        >
          <Logo />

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
        to === "/le-grand-plus"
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

    {to === "/le-grand-plus" && (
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

          <button
            type="button"
            className="focus-ring rounded-full p-2 lg:hidden"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>

        {open && (
          <div
            id="mobile-navigation"
            className="mx-auto mt-2 max-w-7xl rounded-3xl border border-black/10 bg-white p-5 shadow-[0_10px_30px_rgba(0,0,0,0.08)] lg:hidden"
          >
            <nav
              aria-label="Navigation mobile"
              className="grid gap-2"
            >
              {nav.map(([to, label]) => (
  <Link
    key={to}
    to={to}
    className={`flex items-center justify-between rounded-2xl px-4 py-3 font-semibold hover:bg-black/5 ${
      to === "/le-grand-plus" ? "text-[#9a773d]" : ""
    }`}
  >
    <span>{label}</span>

    {to === "/le-grand-plus" && (
      <span className="rounded-full bg-[#c8a45d]/15 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#9a773d]">
        Nouveau
      </span>
    )}
  </Link>
))}

              <Link
                to="/services/web"
                className="rounded-2xl px-4 py-3 font-semibold hover:bg-black/5"
              >
                Conception & refonte web
              </Link>

              <Link
                to="/services/maintenance"
                className="rounded-2xl px-4 py-3 font-semibold hover:bg-black/5"
              >
                Maintenance de site
              </Link>

              <Link
                to="/audit"
                className="mt-2 rounded-2xl border border-black/10 px-4 py-3 text-center font-bold"
              >
                Audit gratuit
              </Link>




              <Link
                to="/rendez-vous"
                className="rounded-2xl bg-[#080808] px-4 py-3 text-center font-bold !text-white"
              >
                Prendre rendez-vous
              </Link>
            </nav>
          </div>
        )}
      </header>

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
              <Link
                to="/audit"
                className="rounded-full border border-black/10 px-4 py-2 text-xs font-bold"
              >
                Audit gratuit
              </Link>

              <Link
                to="/rendez-vous"
                className="rounded-full bg-[#080808] px-4 py-2 text-xs font-bold !text-white"
              >
                Prendre rendez-vous
              </Link>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-black/35">
              Vitrine+
            </p>

            <div className="mt-5 grid gap-3 text-sm font-semibold text-black/60">
              <Link to="/boutique">
                Boutique Vitrine+
              </Link>
              <Link to="/bons-cadeaux">
                Bons cadeaux
              </Link>
              <Link to="/suivi-commande">
                Suivre ma commande
              </Link>
              <Link to="/creation-site-internet">
                Création de site internet
              </Link>

              <Link to="/services/web">
                Conception & refonte web
              </Link>

              <Link to="/services/seo">
                SEO & référencement naturel
              </Link>

              <Link to="/services/maintenance">
                Maintenance de site internet
              </Link>

              <Link to="/audit">
                Audit digital gratuit
              </Link>
              

              <Link to="/realisations">
                Réalisations
              </Link>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-black/35">
              Projet
            </p>

            <div className="mt-5 grid gap-3 text-sm font-semibold text-black/60">
              <Link to="/services">
                Tous nos services
              </Link>

              <Link to="/solutions">
                Nos solutions
              </Link>

              <Link to="/a-propos">
                À propos de Vitrine+
              </Link>

              <Link to="/rendez-vous">
                Prendre rendez-vous
              </Link>

              <Link to="/contact">
                Nous contacter
              </Link>

              <Link to="/boutique">
                Boutique
              </Link>
              <Link to="/conditions-generales-de-vente">
                Conditions générales de vente
              </Link>
              <Link to="/mentions-legales">
                Mentions légales
              </Link>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-14 flex max-w-7xl flex-col gap-3 border-t border-black/10 pt-6 text-xs text-black/35 sm:flex-row sm:items-center sm:justify-between">
          <span>
            © {new Date().getFullYear()} Vitrine+. Tous droits réservés.
          </span>

          <span>Votre entreprise. En mieux.</span>
        </div>
      </footer>
    </div>
  );
}