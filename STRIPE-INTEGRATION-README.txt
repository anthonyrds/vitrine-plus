VITRINE+ — STRIPE V2 (BASE CONSOLIDÉE)
========================================

IMPORTANT
- Le mode doit rester TEST tant que Stripe n'a pas validé l'identité et que les tests n'ont pas été réalisés.
- Aucun secret Stripe n'est inclus dans cette archive.
- Ne jamais ajouter stripe-config.php au dépôt Git.
- Le webhook signé est la source de vérité pour marquer une commande payée.
- La page de retour du navigateur ne doit jamais déclencher une livraison.

FICHIERS
- public/stripe-checkout.php : Checkout pour commandes boutique, bons cadeaux,
  Journal (12,90 €/mois) et maintenance (abonnements mensuels).
- public/stripe-admin-payment.php : création de lien de paiement pour acompte
  ou solde de site depuis un appel authentifié de l'administration.
- public/stripe-webhook.php : vérification de signature et mise à jour des journaux.
- public/stripe-config.example.php : modèle de configuration privée.
- src/lib/stripe.ts : client Checkout typé.
- src/pages/Shop.tsx : le paiement carte est lancé après création de commande.

INSTALLATION
1. Déployer le contenu de cette archive en conservant les fichiers de données existants.
2. Sur le serveur, copier public/stripe-config.example.php vers public/stripe-config.php.
3. Renseigner une clé sk_test_ et le secret whsec_ du webhook TEST.
4. Vérifier que PHP cURL est activé.
5. Créer le webhook Stripe TEST vers https://vitrineplus.fr/stripe-webhook.php.
   Événements recommandés :
   checkout.session.completed
   invoice.paid
   invoice.payment_failed
   customer.subscription.updated
   customer.subscription.deleted
   charge.refunded
6. Tester une commande boutique, un bon cadeau et un abonnement test.
7. Vérifier les fichiers de données sur le serveur et l'administration avant tout passage en LIVE.

MAINTENANCE
Les montants des abonnements sont définis côté serveur dans stripe-config.php :
V+ Care 49 €/mois, V+ Growth 149 €/mois, V+ Performance 299 €/mois.
Vérifier ces prix avant activation commerciale.

PRESTATIONS DE CRÉATION DE SITE
stripe-admin-payment.php accepte une requête POST JSON authentifiée Basic Auth :
{
  "service_type": "website_deposit",
  "order_reference": "DEVIS-123",
  "email": "client@example.fr",
  "amount_cents": 99500,
  "description": "Acompte site GROW"
}
ou service_type = website_balance pour le solde.
Le montant est fourni par l'administrateur depuis le devis accepté. Ne pas exposer
cet endpoint à un formulaire public. L'endpoint crée un Checkout mais le rattachement
à un devis/CRM et son interface de déclenchement dans le back-office restent à
connecter avant utilisation opérationnelle.

À FINALISER AVANT PRODUCTION
- Interface admin pour créer les liens acompte/solde et consulter le ledger Stripe.
- Emission et envoi automatique des bons cadeaux après paiement (le webhook les
  marque paid_to_issue pour éviter toute émission non contrôlée).
- Affichage des métriques Stripe dans les écrans Journal/Commerce.
- Parcours public d'abonnement Journal/maintenance avec formulaire e-mail et
  mentions contractuelles/CGV adaptées.
- Pages de retour /paiement-confirme et /paiement-annule.
- Vérification du build npm et tests de bout en bout sur l'hébergement.
- Contrôler la conformité juridique/fiscale des abonnements et cartes cadeaux.

SECURITE
- Les clés sk_test_, sk_live_ et whsec_ restent côté serveur.
- Ne jamais committer public/stripe-config.php.
- Configurer le serveur pour bloquer l'accès HTTP direct à stripe-config.php.
- Le endpoint admin exige l'authentification Basic Auth existante.
- Conserver les sauvegardes avant déploiement.
