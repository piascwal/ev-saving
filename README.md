# EV Saving — compteur d'économies

> **Avertissement — à lire avant tout usage.** Application de divertissement,
> fournie sans aucune garantie. **Elle ne doit en aucun cas être utilisée par le
> conducteur d'un véhicule en circulation.** Toute manipulation se fait véhicule
> à l'arrêt et moteur coupé, ou par un passager. L'utilisateur reste seul
> responsable du respect du code de la route ; l'éditeur décline toute
> responsabilité en cas d'accident, d'infraction ou de dommage. Les chiffres
> affichés sont des ordres de grandeur indicatifs, sans valeur de mesure ni de
> conseil. Voir [CONDITIONS.md](CONDITIONS.md) — leur acceptation est demandée
> au premier lancement.

Application web (PWA) qui compte **en direct l'argent économisé** en roulant en
électrique, plutôt qu'avec un véhicule thermique de référence. La distance est
mesurée par le **GPS de l'appareil**, ce qui la rend utilisable telle quelle
depuis le navigateur d'une voiture type Tesla.

## Interface

![Écran Trajet en paysage](captures/trajet-paysage.png)

L'application se présente comme un **tableau de bord en tôle laquée verte**.
Chaque matière a un rôle, et la lumière vient toujours du haut :

| Matière | Rôle |
| --- | --- |
| Laque verte | le fond, la carrosserie |
| Satin noir | ce qui porte de l'information : boîtiers, cadrans, panneaux |
| Ivoire | les chiffres et les valeurs |
| Aluminium | ce qui s'enfonce : boutons d'action, position active d'un sélecteur |

Deux couleurs seulement ont un sens : **vermillon** pour le thermique, **vert
d'eau** pour l'électrique.

- **Compteur à rouleaux** : le montant économisé tourne comme un vrai compteur
  kilométrique, chaque rouleau étant entraîné par la fin de course de son voisin
  de droite. Le millième d'euro, sans valeur monétaire, est un petit rouleau
  gris. À chaque euro de plus, un éclat fait une fois le tour du boîtier.
- **Deux cadrans** : la vitesse et la distance à gauche ; à droite, le coût aux
  100 km avec une aiguille par énergie, l'arc entre les deux étant l'économie.
- **Quatre grandes touches** : Trajet, Véhicules, Tarifs, Réglages. À gauche en
  paysage, en bas en portrait.
- **Pensé pour l'écran d'une voiture** : tout ce qui se presse mesure au moins
  56 px de haut, l'écran Trajet tient sans défilement, les valeurs se règlent
  avec − et + (appui maintenu pour défiler) sans ouvrir le clavier, les
  véhicules se choisissent dans une liste à grandes lignes et les confirmations
  ont leurs propres touches.

Les instruments (rouleaux, cadrans) sont dans `cadrans.js`, le reste du rendu est
en CSS et SVG, sans image. Les polices (Barlow, licence OFL) sont livrées avec
l'application, qui ne charge rien d'un site tiers. `prefers-reduced-motion`
supprime les animations.

## HTTPS obligatoire

Les navigateurs ne donnent accès au GPS que depuis une **origine sécurisée** :
`https://…` ou `http://localhost`. Ouvert autrement (fichier `file://`, adresse
`http://` d'un réseau local), la demande d'autorisation n'apparaît pas et aucune
position n'arrive — l'application le signale alors sur l'écran Trajet.

Le dépôt contient un workflow `.github/workflows/pages.yml` qui publie le dossier
sur GitHub Pages à chaque `push` sur `main`. Activez-le une fois dans
*Settings → Pages → Source: GitHub Actions*, puis ouvrez l'URL `https://…` dans
le véhicule.

## Fonctionnement

1. L'application demande l'autorisation d'accéder à la position (bouton
   « Autoriser le GPS »). Aucune donnée ne sort de l'appareil : pas de serveur,
   pas d'appel réseau, tout est stocké dans le navigateur.
2. **Le suivi démarre tout seul**, sans rien avoir à presser : dès que la
   position est autorisée, `watchPosition` tourne et la distance s'accumule
   tant que l'application reste ouverte. À la visite suivante, l'autorisation
   étant déjà accordée, la mesure reprend au chargement de la page.
3. Le compteur affiche l'économie du trajet, le coût électrique, le coût
   thermique équivalent, la vitesse et le CO₂ évité. Sur le montant économisé
   uniquement, un troisième chiffre après la virgule reste affiché en gris — il
   n'a pas cours monétaire — et les rouleaux tournent ; le reste s'affiche
   normalement.
4. « Terminer le trajet » clôt le trajet et l'ajoute au cumul de
   tous les trajets, après confirmation. Le total « Depuis le début » inclut
   déjà le trajet en cours avant même ce clic : il avance en direct, sans
   animation ni millième — ces effets restent réservés au montant économisé sur
   le trajet. La clôture ne provoque donc aucun saut : le total était déjà à
   jour. Le suivi, lui, ne s'arrête pas : un nouveau trajet commence aussitôt.
   Les kilomètres et le CO₂ du cumul portent une décimale : à l'unité près, ils
   ne bougeaient qu'une fois par kilomètre (et une fois tous les sept kilomètres
   pour le CO₂), ce qui donnait l'impression d'un total figé.

En cas de problème, le **diagnostic GPS** de l'écran *Réglages* indique si
la page est sécurisée, si l'API est disponible, l'état de l'autorisation, le
nombre de positions reçues et filtrées, la source des positions, la distance
brute, l'intervalle entre deux points, la cohérence de l'horodatage du
récepteur, le motif du dernier filtrage et la dernière erreur rencontrée.

L'intervalle entre deux points est mesuré sur l'horloge de l'appareil, à la
réception : l'horodatage renvoyé par le récepteur n'est pas fiable partout, et
une seconde mal mesurée suffirait à faire passer chaque segment pour un saut de
position — la distance resterait alors à zéro alors que la vitesse, lue
directement, continuerait d'avancer.

Robustesse du suivi : une position est demandée immédiatement au démarrage sans
attendre le premier événement ; dès que plus aucune position n'arrive pendant 8 s,
des appels ponctuels prennent le relais (certains navigateurs embarqués n'émettent
jamais via `watchPosition`) ; l'affichage est rafraîchi chaque seconde ; sans
nouveau point la vitesse retombe à zéro et l'interruption est signalée ; une
demande d'autorisation restée sans réponse est signalée au bout de 8 s au lieu de
rester muette.

## Calcul

```
coût thermique  = distance/100 × conso (L/100 km)   × prix carburant (€/L)
coût électrique = distance/100 × conso (kWh/100 km) × prix électricité (€/kWh)
économie        = coût thermique − coût électrique
```

## Configuration

Par défaut, l'application compare une **Tesla Model Y Standard (2026)** à un
**VW Tiguan 1.5 eTSI 150**, l'équivalent thermique le plus proche en gabarit et
en usage. Les deux se changent dans les réglages.

- **Véhicule thermique de référence** : une vingtaine de modèles courants
  (E10, SP98, gazole), ou **votre propre véhicule** — nom, carburant (E10, SP98,
  gazole, E85, GPL), consommation moyenne et consommation réelle observée.
- **Consommation utilisée** : au choix la **consommation moyenne** annoncée
  (cycle mixte) ou la **consommation réelle observée**, modifiable au litre près.
- **Véhicule électrique** : Model Y Standard par défaut, autres Tesla et modèles
  concurrents disponibles, consommation kWh/100 km ajustable.
- **Prix à la pompe** : gazole, SP98, SP95-E10, E85 et GPL, au millième d'euro.
  Le prix appliqué est celui du carburant du véhicule de référence choisi.
- **Prix de l'électricité** : au choix un **prix unique** du kWh, ou un **mix
  domicile / recharge publique** avec le curseur de répartition — le prix retenu
  est alors la moyenne pondérée des deux. Raccourcis pour les tarifs courants
  (Base, heures creuses, Tempo bleu HC, Superchargeur, Ionity, borne AC),
  chacun restant modifiable au chiffre près ; `0` si la recharge est gratuite.
- **Écran allumé** pendant le trajet (Wake Lock), utile à bord.

Ces réglages sont répartis sur trois écrans : **Véhicules**, **Tarifs** et
**Réglages**.

Tous les réglages, le trajet en cours et le cumul sont conservés dans le
`localStorage` de l'appareil.

## Mises à jour et cache

`styles.css`, `app.js`, `cadrans.js` et `vehicles.js` sont référencés avec un paramètre de
version (`?v=24`) et importés ainsi entre eux. À chaque changement de l'un de
ces quatre fichiers, incrémenter ce numéro partout où il apparaît (les liens
dans `index.html`, les imports en tête de `app.js`, `VERSION` dans `sw.js`) :
sans cela, un appareil qui a déjà visité l'application peut charger un fichier
à jour aux côtés d'un autre resté sur son ancienne version — deux versions
mélangées produisant un rendu incohérent (des unités dupliquées, par exemple).
Le nom d'URL différent force chaque fichier à être retéléchargé ensemble, quel
que soit l'état du cache HTTP du navigateur, du CDN ou du service worker.

## Lancer en local

Un serveur statique suffit — la géolocalisation et le service worker exigent
`https://` ou `localhost` :

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Pour l'usage en voiture, publiez le dossier sur n'importe quel hébergement
statique en HTTPS (GitHub Pages, Netlify, Cloudflare Pages…) et ouvrez l'URL
dans le navigateur du véhicule.

## Conditions d'utilisation

Les conditions complètes figurent dans [CONDITIONS.md](CONDITIONS.md) et sont
présentées dans l'application au premier lancement : leur acceptation explicite,
avec engagement de ne pas utiliser l'application en conduisant, est nécessaire
avant toute demande de position. Elles restent consultables à tout moment depuis
l'écran *Réglages*. Le code est publié sous licence MIT, sans garantie
(voir [LICENSE](LICENSE)).

## Précision

Les positions sont lissées par un filtre de Kalman à une dimension dont la
variance de mesure est la précision annoncée : sans cela, l'oscillation du
récepteur à l'arrêt est comptée comme de la distance parcourue. Une position
annoncée à plus de 500 m près ne vient pas du GPS mais des antennes ou du
Wi-Fi ; l'application l'écarte et le signale dans la ligne d'état.

Les points dont la précision dépasse 200 m sont ignorés, ainsi que les sauts de
position au-delà de 250 km/h. En dessous, le seuil de bruit vaut la moitié de la
précision annoncée, plafonné à 15 m : un récepteur pessimiste ne fige donc pas la
distance. Un déplacement sous ce seuil n'est pas perdu — le point de référence est
conservé et la distance s'accumule jusqu'à le dépasser ; et si le récepteur
annonce une vitesse réelle, celle-ci est intégrée sur l'intervalle plutôt que
d'attendre. La distance mesurée reste légèrement inférieure à celle du
compteur du véhicule.

Les consommations livrées avec l'application sont des ordres de grandeur : pour
un chiffre juste, saisissez votre consommation réelle observée.
