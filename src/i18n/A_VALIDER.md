# Traductions à valider (dioula, baoulé)

Les textes dioula et baoulé de LanfiaLink Commerce et LanfiaLink Terrain sont des **propositions non relues**.
Dans l'app, ces langues portent la mention « À valider » ; tout texte non traduit s'affiche en français.

**Pour le locuteur** : pour chaque ligne, corriger la proposition ou en écrire une (colonne vide = pas encore traduit).
Garder tels quels les éléments entre accolades ({amount}, {id}…) : ils sont remplacés par des montants, numéros, noms.
Les textes doivent rester courts (boutons, onglets).

**Pour le développeur** : reporter les corrections dans `src/i18n/dyu.js` et `src/i18n/bci.js` (fichiers identiques dans
BoutiqueApp et VendeurApp), puis passer `status: 'valide'` quand une langue est entièrement relue : la mention
« À valider » disparaît. Régénérer cette fiche : `node scripts/fiche-traductions.mjs src/i18n > src/i18n/A_VALIDER.md`.

La lecture vocale reste en français (aucune voix dioula/baoulé sur les téléphones) ; piste suivante : enregistrer
les messages `speak.*` par un locuteur et les jouer comme fichiers audio.

155 textes ; proposés : dioula 46, baoulé 20.

| Clé | Français | Dioula (proposition) | Baoulé (proposition) |
|---|---|---|---|
| `common.ok` | OK | Awa | Ɔ ti kpa |
| `common.cancel` | Annuler | A to |  |
| `common.close` | Fermer | A datugu |  |
| `common.later` | Plus tard | O kɔfɛ |  |
| `common.yes` | Oui | Ɔwɔ | Ɛhɛn |
| `common.no` | Non | Ayi | Cɛcɛ |
| `common.error` | Erreur | Fili |  |
| `common.listen` | Écouter | A lamɛn | Tie |
| `common.send` | Envoyer | A ci | Sunman |
| `common.version` | Version |  |  |
| `common.logout` | Se déconnecter | Bɔ |  |
| `common.logoutConfirm` | Vous devrez saisir à nouveau vos identifiants. |  |  |
| `common.retry` | Réessayer |  |  |
| `common.none` | Aucun |  |  |
| `tabs.home` | Accueil | So | Awlo |
| `tabs.order` | Commander | Komandi | Kɔmandi |
| `tabs.orders` | Commandes | Komandiw | Kɔmandi mun |
| `tabs.financing` | Financement |  |  |
| `tabs.credit` | Crédit |  |  |
| `tabs.account` | Compte | N yɛrɛ |  |
| `tabs.sell` | Vendre | Feere | Tɔn |
| `tabs.performance` | Performances | N ka baara |  |
| `tabs.day` | Ma journée | N ka tile |  |
| `tabs.shops` | Boutiques | Butikiw | Butiki mun |
| `tabs.team` | Équipe | Jɛkulu |  |
| `field.routes` | Tournées |  |  |
| `field.missions` | Missions |  |  |
| `titles.myShop` | Ma boutique | N ka butiki | N butiki |
| `titles.myOrders` | Mes commandes | N ka komandiw |  |
| `titles.credit` | Crédit & financement |  |  |
| `lang.title` | Langue | Kan | Aniɛn |
| `lang.choose` | Choisir la langue | Kan sugandi | Aniɛn fa |
| `lang.pending` | À valider | K'a lajɛ | Be nian i su |
| `lang.pendingNote` | Traduction en cours de validation par un locuteur. Les textes non traduits restent en français. |  |  |
| `lang.voiceNote` | La lecture vocale se fait en français (pas encore de voix dioula ou baoulé). |  |  |
| `lang.voice` | Lecture vocale |  |  |
| `lang.voiceOn` | Lire à voix haute les montants et messages importants |  |  |
| `login.tagline` | Vendre, commander et encaisser |  |  |
| `login.taglineField` | Recenser, visiter, vérifier |  |  |
| `login.username` | Identifiant | I tɔgɔ |  |
| `login.password` | Mot de passe | Gundo daɲɛ |  |
| `login.submit` | Se connecter | Don |  |
| `login.noProfile` | Ce compte n'est rattaché ni à une boutique ni à un vendeur-livreur. Contactez LanfiaLink. |  |  |
| `account.shop` | Ma boutique | N ka butiki | N butiki |
| `account.name` | Nom |  |  |
| `account.owner` | Gérant |  |  |
| `account.phone` | Téléphone | Telefɔni |  |
| `account.address` | Adresse |  |  |
| `account.lastCheck` | Dernière vérification |  |  |
| `account.wrongInfo` | Une information est fausse ? Signalez-la à votre agent LanfiaLink lors de sa prochaine visite. |  |  |
| `account.consentTitle` | Partage de mes données |  |  |
| `account.consentText` | J'accepte que LanfiaLink partage la fiche de ma boutique (identité, localisation, score) avec ses partenaires (marques, distributeurs, banques) pour me proposer des offres et services. |  |  |
| `account.consentOn` | Accordé le {date}. Vous pouvez le retirer à tout moment. |  |  |
| `account.consentOff` | Sans votre accord, votre fiche n'est jamais transmise à un partenaire. |  |  |
| `account.server` | Serveur : {url} |  |  |
| `account.smsTitle` | Commander par SMS ou WhatsApp |  |  |
| `account.smsText` | Sans internet, envoyez un message depuis le téléphone de la boutique :<br>CATALOGUE : liste des distributeurs<br>CATALOGUE 7 : produits du distributeur 7<br>CMD 12x4 15x2 : commander<br>STATUT : ma dernière commande |  |  |
| `account.salesRep` | Commercial |  |  |
| `account.fieldAgent` | Commercial terrain |  |  |
| `account.supervisor` | Superviseur |  |  |
| `account.sector` | Secteur : {zones} |  |  |
| `account.activity` | Activité |  |  |
| `account.app` | Application |  |  |
| `account.pendingUploads` | Envois en attente |  |  |
| `account.sendPending` | Envoyer ({count}) |  |  |
| `home.monthOrders` | Commandes du mois |  |  |
| `home.open` | En cours |  |  |
| `home.toDeliver` | à livrer |  |  |
| `home.toPay` | Reste à payer | Wari min ka kan ka sara |  |
| `home.score` | Mon LanfiaScore : {score}/100 |  |  |
| `home.grade` | Classe {grade} |  |  |
| `home.progress` | Pour progresser |  |  |
| `home.scoreNote` | Score de capacité commerciale : il aide à vous proposer des services (financement de stock, offres de marques). |  |  |
| `home.restock` | Réassort suggéré |  |  |
| `home.restockEmpty` | Rien à recommander pour l'instant |  |  |
| `home.orderThese` | Commander ces produits |  |  |
| `shop.chooseSupplier` | Choisissez le distributeur chez qui commander. |  |  |
| `shop.noSupplier` | Aucun distributeur disponible |  |  |
| `shop.noCatalog` | Aucun catalogue n'est encore en ligne. |  |  |
| `shop.products` | {count} produits |  |  |
| `shop.near` | Près de vous |  |  |
| `shop.suppliers` | Distributeurs |  |  |
| `shop.search` | Rechercher un produit | Fɛn ɲinin |  |
| `shop.noStock` | Aucun produit en stock |  |  |
| `shop.inStock` | {count} en stock |  |  |
| `shop.note` | Note pour le distributeur (facultatif) |  |  |
| `shop.notePlaceholder` | Créneau de livraison, précisions… |  |  |
| `shop.items` | {count} article(s) |  |  |
| `shop.submit` | Envoyer la commande | Komandi ci |  |
| `shop.sent` | Commande envoyée | Komandi cira |  |
| `shop.sentText` | Commande n°{id} de {amount} transmise à {supplier}. |  |  |
| `shop.seeOrders` | Voir mes commandes |  |  |
| `shop.shareReceipt` | Envoyer le reçu |  |  |
| `orders.empty` | Aucune commande |  |  |
| `orders.emptyText` | Passez votre première commande depuis l'onglet Commander. |  |  |
| `orders.number` | Commande n°{id} |  |  |
| `orders.productsCount` | {count} produit(s) |  |  |
| `orders.supplier` | Distributeur |  |  |
| `orders.date` | Date |  |  |
| `orders.status` | Statut |  |  |
| `orders.deliveredOn` | Livrée le |  |  |
| `orders.products` | Produits |  |  |
| `orders.total` | Total | A bɛɛ lajɛlen | I kwlaa |
| `orders.paid` | Déjà payé |  |  |
| `orders.pendingPay` | Paiement en attente |  |  |
| `orders.balance` | Reste à payer | Wari min tora |  |
| `orders.payments` | Paiements |  |  |
| `orders.pay` | Payer | A sara |  |
| `orders.received` | J'ai reçu la livraison |  |  |
| `orders.report` | Signaler un problème |  |  |
| `orders.cancel` | Annuler la commande |  |  |
| `orders.cancelConfirm` | Annuler la commande ? |  |  |
| `orders.cancelYes` | Oui, annuler |  |  |
| `orders.share` | Envoyer le reçu |  |  |
| `receipt.title` | Envoyer le reçu | Resi ci |  |
| `receipt.subtitle` | Le client reçoit le détail par WhatsApp ou SMS. |  |  |
| `receipt.phone` | Numéro du client | Sannikɛla ka telefɔni |  |
| `receipt.phonePlaceholder` | 07 00 00 00 00 |  |  |
| `receipt.language` | Langue du reçu | Resi kan |  |
| `receipt.whatsapp` | WhatsApp |  |  |
| `receipt.sms` | SMS |  |  |
| `receipt.supplierPhone` | Distributeur |  |  |
| `receipt.myPhone` | Ma boutique |  |  |
| `receipt.noApp` | Impossible d'ouvrir {app} sur ce téléphone. |  |  |
| `receipt.header` | Reçu LanfiaLink | LanfiaLink resi | LanfiaLink resi |
| `receipt.sale` | Vente | Feere |  |
| `receipt.order` | Commande n°{id} |  |  |
| `receipt.date` | Date : {date} |  |  |
| `receipt.seller` | Vendeur : {name} |  |  |
| `receipt.customer` | Client : {name} | Sannikɛla : {name} |  |
| `receipt.supplier` | Distributeur : {name} |  |  |
| `receipt.line` | - {name} x{qty} : {amount} |  |  |
| `receipt.total` | Total : {amount} | A bɛɛ lajɛlen : {amount} | I kwlaa : {amount} |
| `receipt.paid` | Payé : {amount} |  |  |
| `receipt.balance` | Reste à payer : {amount} |  |  |
| `receipt.thanks` | Merci pour votre confiance ! | I ni ce ! | N ga mo ! |
| `sale.modes.ambulant` | Ambulante |  |  |
| `sale.modes.ambulantSub` | Votre stock et vos ventes en pushcart |  |  |
| `sale.modes.shops` | Boutiques |  |  |
| `sale.modes.shopsSub` | Ventes aux points de vente |  |  |
| `sale.modes.clients` | Clients |  |  |
| `sale.modes.clientsSub` | Clients servis en pushcart |  |  |
| `sale.title` | Ventes | Feereli |  |
| `sale.saved` | Vente enregistrée | Feere sɛbɛnna | Tɔnlɛ’n i klɛli |
| `sale.savedText` | {qty} unité(s) vendue(s) à {customer}<br>Montant : {amount} |  |  |
| `speak.amount` | {amount} francs CFA |  |  |
| `speak.saleSaved` | Vente enregistrée. {qty} unités pour {customer}. Montant : {amount} francs CFA. |  |  |
| `speak.orderSent` | Commande envoyée. Numéro {id}. Total : {amount} francs CFA. |  |  |
| `speak.orderSummary` | Commande numéro {id}. {status}. Total {total} francs CFA. Reste à payer {balance} francs CFA. |  |  |
| `speak.cart` | {count} articles. Total : {amount} francs CFA. |  |  |
| `speak.home` | {shop}. Reste à payer : {amount} francs CFA. {count} commandes en cours. |  |  |
| `speak.pendingUploads` | {count} envois en attente. |  |  |
| `speak.visitProved` | Visite prouvée. Vous étiez sur place. |  |  |
| `speak.visitOutside` | Visite enregistrée, hors du périmètre GPS. Elle ne compte pas comme preuve. |  |  |
| `speak.visitOffline` | Visite enregistrée hors ligne. Elle sera envoyée au retour du réseau. |  |  |
