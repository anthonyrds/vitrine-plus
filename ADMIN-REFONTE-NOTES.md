# Vitrine+ — refonte CRM, audience et revenus

## Modules ajoutés

- Menu public : « Le Journal » pointe vers `/journal`.
- Abonnements de services : page `/abonnements`, alimentée par `public/service-plans.php`.
- Administration > Revenus & Stripe : gestion du catalogue d'abonnements, suivi du registre Stripe, création de liens de paiement ponctuels et demande de résiliation en fin de période.
- Administration > Audience par page : pages vues, visiteurs uniques pseudonymisés, sessions, sources et conversions sur 30 jours.
- Mesure d'audience : déclenchée uniquement après acceptation du bandeau de consentement. Aucun suivi d'adresse IP n'est enregistré par ce module.
- Formulaires Contact et Audit : enregistrement des demandes dans les fichiers que le CRM lit déjà.
- CRM : les prospects créés manuellement et les clients issus de Stripe sont maintenant réintégrés dans la liste centrale.
- Identité : nom du responsable de publication remplacé par Anthony Radduso.
- Sécurité : accès HTTP direct à `stripe-config.php` bloqué dans `.htaccess`.

## Données privées à conserver sur le serveur

Ne pas remplacer ni supprimer :
- `public/stripe-config.php`
- `public/vitrine-mail-config.php`
- `public/vitrine-data/`
- toute donnée client, commande, abonnement ou édition déjà stockée.

Le fichier `public/stripe-config.php` ne doit jamais être ajouté au dépôt Git.

## Abonnements de services

Les offres créées dans l'administration sont enregistrées dans :
`public/vitrine-data/services/plans.json`

Le prix est stocké en centimes et le serveur le relit au moment de créer la session Stripe. Le navigateur ne décide jamais du montant à facturer.

## Webhooks Stripe

Le endpoint reste :
`https://vitrineplus.fr/stripe-webhook.php`

Événements à activer dans le Dashboard Stripe :
- `checkout.session.completed`
- `invoice.paid`
- `invoice.payment_failed`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `charge.refunded`

Le registre local est stocké dans `public/vitrine-data/stripe/ledger.json`. Le webhook vérifie la signature Stripe et déduplique les identifiants d'événements.

## Tests avant mise en production

1. Vérifier que le site est servi en HTTPS.
2. Vérifier que `stripe-config.php` contient la bonne clé et le secret webhook du mode choisi.
3. Vérifier que les événements webhook ci-dessus sont actifs.
4. Créer une offre test dans l'administration et vérifier qu'elle apparaît sur `/abonnements`.
5. Souscrire en mode test et vérifier l'apparition de l'abonnement dans Revenus & Stripe et du client dans le CRM.
6. Tester un lien de paiement ponctuel en mode test.
7. Tester une demande de résiliation en fin de période sur un abonnement test.
8. Accepter le bandeau de mesure d'audience, naviguer entre plusieurs pages et vérifier le rapport Audience.
9. Refuser le bandeau et vérifier qu'aucune nouvelle page vue n'est enregistrée.
10. Envoyer un formulaire Contact et un Audit et vérifier leur apparition dans Prospects.

## Limites de mesure

Les statistiques ne représentent que les visiteurs ayant accepté le suivi. Elles ne constituent pas une mesure exhaustive des visiteurs refusant les traceurs ou utilisant des protections de confidentialité. Le MRR est estimé à partir des abonnements actifs présents dans le registre local ; il ne remplace pas un rapprochement comptable Stripe.
