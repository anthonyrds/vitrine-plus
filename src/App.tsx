import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router-dom";

import Layout from "./components/Layout";
import AdminDashboard from "./pages/AdminDashboard";
import { ShopHome, ShopCategoryPage, ShopProduct, ShopCart, ShopCheckout, GiftCards, ShopTerms, ShopTracking } from "./pages/Shop";

import Home from "./pages/Home";
import GrandPlus from "./pages/GrandPlus";
import ReglementGrandPlus from "./pages/ReglementGrandPlus";
import JournalSubscribe from "./pages/JournalSubscribe";
import { PaymentSuccess, PaymentCancel } from "./pages/PaymentReturn";

const Services = lazy(() => import("./pages/Services"));
const ServiceSubscriptions = lazy(() => import("./pages/ServiceSubscriptions"));
const Web = lazy(() => import("./pages/Web"));
const CreationSiteInternet = lazy(() => import("./pages/CreationSiteInternet"));
const Maintenance = lazy(() => import("./pages/Maintenance"));
const SEO = lazy(() => import("./pages/SEO"));
const AI = lazy(() => import("./pages/AI"));
const Realisations = lazy(() => import("./pages/Realisations"));
const Solutions = lazy(() => import("./pages/Solutions"));
const About = lazy(() => import("./pages/About"));
const Audit = lazy(() => import("./pages/Audit"));
const Booking = lazy(() => import("./pages/Booking"));
const Contact = lazy(() => import("./pages/Contact"));
const Legal = lazy(() => import("./pages/Legal"));
const NotFound = lazy(() => import("./pages/NotFound"));

function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center bg-white">
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-black/10 border-t-[#c8a45d]" />
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* =========================================================
            ADMINISTRATION PRIVÉE
        ========================================================= */}
        <Route path="/admin" element={<AdminDashboard />} />

        {/* =========================================================
            SITE PUBLIC
        ========================================================= */}
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/boutique" element={<ShopHome />} />
          <Route path="/boutique/categorie/:categoryId" element={<ShopCategoryPage />} />
          <Route path="/boutique/:slug" element={<ShopProduct />} />
          <Route path="/panier" element={<ShopCart />} />
          <Route path="/commande" element={<ShopCheckout />} />
          <Route path="/bons-cadeaux" element={<GiftCards />} />
          <Route path="/journal" element={<JournalSubscribe />} />
          <Route path="/abonnements" element={<ServiceSubscriptions />} />
          <Route path="/paiement-confirme" element={<PaymentSuccess />} />
          <Route path="/paiement-annule" element={<PaymentCancel />} />
          <Route path="/suivi-commande" element={<ShopTracking />} />
          <Route path="/conditions-generales-de-vente" element={<ShopTerms />} />

          <Route path="/services" element={<Services />} />
          <Route path="/services/web" element={<Web />} />
          <Route
            path="/creation-site-internet"
            element={<CreationSiteInternet />}
          />

          <Route
            path="/services/maintenance"
            element={<Maintenance />}
          />

          <Route path="/services/seo" element={<SEO />} />
          <Route path="/services/ia" element={<AI />} />

          <Route path="/realisations" element={<Realisations />} />
          <Route path="/solutions" element={<Solutions />} />
          <Route path="/a-propos" element={<About />} />

          <Route path="/le-grand-plus" element={<GrandPlus />} />
          <Route
            path="/reglement-grand-plus"
            element={<ReglementGrandPlus />}
          />

          <Route path="/audit" element={<Audit />} />
          <Route path="/rendez-vous" element={<Booking />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/mentions-legales" element={<Legal />} />

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}