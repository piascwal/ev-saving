// Instruments du tableau de bord : compteur à rouleaux et cadrans à aiguille.
// Rien ici ne connaît le GPS ni les prix : app.js fournit les valeurs.

const mouvementReduit = matchMedia('(prefers-reduced-motion: reduce)');

/* ----------------------- compteur à rouleaux ---------------------- */

const DECIMALES = 3;   // deux décimales utiles, plus le millième (petit rouleau)
const DUREE_MS = 950;  // un peu moins que la seconde séparant deux rafraîchissements

// Bande d'un rouleau : le 9 avant le 0 et le 0-1 après le 9 laissent dépasser le
// chiffre voisin en haut et en bas de la fenêtre, comme sur un vrai tambour.
const BANDE = [9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1];

export function creerRouleaux(hote) {
  let bandes = [];       // de la plus faible décimale à la plus forte
  let entiers = 0;
  let affiche = null;    // valeur montrée, en millièmes, fractionnaire en mouvement
  let cible = null;
  let image = 0;

  const signe = document.createElement('span');
  signe.className = 'signe';
  signe.textContent = '−';

  function rouleau(classe) {
    const r = document.createElement('span');
    r.className = `rouleau ${classe}`;
    const bande = document.createElement('span');
    bande.className = 'bande';
    for (const c of BANDE) {
      const chiffre = document.createElement('span');
      chiffre.textContent = c;
      bande.append(chiffre);
    }
    r.append(bande);
    return r;
  }

  function construire(n) {
    entiers = n;
    const virgule = document.createElement('span');
    virgule.className = 'virgule';
    virgule.textContent = ',';
    const euro = document.createElement('span');
    euro.className = 'euro';
    euro.textContent = '€';
    const elements = [
      ...Array.from({ length: n }, () => rouleau('entier')),
      rouleau('decimale'), rouleau('decimale'), rouleau('millieme'),
    ];
    bandes = elements.map((r) => r.firstChild).reverse();
    hote.replaceChildren(signe, ...elements.slice(0, n), virgule, ...elements.slice(n), euro);
    dimensionner();
  }

  // La hauteur des rouleaux occupe toute la place disponible, dans les deux sens.
  function dimensionner() {
    const l = hote.clientWidth;
    const h = hote.clientHeight;
    if (!l || !h) return;
    const largeurs = (entiers + 2) * 0.62 + 1.35 + (signe.hidden ? 0 : 0.4);
    hote.style.setProperty('--h', `${Math.floor(Math.min(h, l / largeurs))}px`);
  }

  function peindre() {
    const v = Math.abs(affiche);
    let precedent = 0;
    bandes.forEach((bande, rang) => {
      // Un rouleau n'avance qu'à la fin du passage de 9 à 0 de son voisin de
      // droite, pour rester lisible le plus longtemps possible ; seul le dernier tourne en continu.
      const position = rang === 0
        ? v % 10
        : (Math.floor(v / 10 ** rang) % 10) + Math.max(precedent - 9.5, 0) * 2;
      precedent = position;
      bande.style.transform = `translateY(${(-(position + 1) / BANDE.length) * 100}%)`;
      // Les zéros de tête s'effacent : le montant se lit d'un coup d'œil.
      bande.parentElement.classList.toggle(
        'vide', rang > DECIMALES && v < 10 ** rang - 1);
    });
  }

  function afficher(euros) {
    const nouvelle = Math.round(euros * 1000);
    if (nouvelle === cible) return;
    const premierRendu = cible === null;
    cible = nouvelle;

    const n = Math.max(2, String(Math.floor(Math.abs(cible) / 1000)).length);
    const negatif = cible < 0;
    if (n !== entiers || signe.hidden === negatif) {
      signe.hidden = !negatif;
      construire(n);
    }

    cancelAnimationFrame(image);
    if (premierRendu || mouvementReduit.matches || document.hidden) {
      affiche = cible;
      peindre();
      return;
    }
    const depart = affiche;
    const t0 = performance.now();
    const avancer = (t) => {
      const p = Math.min(Math.max((t - t0) / DUREE_MS, 0), 1);
      affiche = p === 1 ? cible : depart + (cible - depart) * p;
      peindre();
      if (p < 1) image = requestAnimationFrame(avancer);
    };
    image = requestAnimationFrame(avancer);
  }

  if ('ResizeObserver' in window) new ResizeObserver(dimensionner).observe(hote);
  else window.addEventListener('resize', dimensionner);
  return { afficher, dimensionner };
}

/* ------------------------ cadrans à aiguille ---------------------- */

const ANGLE_MIN = -128;
const ANGLE_MAX = 128;
const C = 200; // centre du dessin, dans une boîte de 400 × 400

const angle = (valeur, max) =>
  ANGLE_MIN + (Math.min(Math.max(valeur, 0), max) / max) * (ANGLE_MAX - ANGLE_MIN);

function polaire(rayon, deg) {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(C + rayon * Math.cos(a)).toFixed(1)} ${(C + rayon * Math.sin(a)).toFixed(1)}`;
}

function arc(rayon, de, a) {
  return `M${polaire(rayon, de)}A${rayon} ${rayon} 0 ${a - de > 180 ? 1 : 0} 1 ${polaire(rayon, a)}`;
}

function graduations(max, pas, sousPas) {
  let svg = '';
  const n = Math.round(max / sousPas);
  const parChiffre = Math.round(pas / sousPas);
  for (let i = 0; i <= n; i++) {
    const deg = angle(i * sousPas, max);
    const majeure = i % parChiffre === 0;
    svg += `<path class="${majeure ? 'trait-fort' : 'trait'}" d="M${polaire(184, deg)}L${polaire(majeure ? 162 : 172, deg)}"/>`;
    if (majeure) {
      const [x, y] = polaire(137, deg).split(' ');
      svg += `<text class="graduation" x="${x}" y="${y}">${i * sousPas}</text>`;
    }
  }
  return svg;
}

const aiguille = (classe) => `
  <g class="aiguille ${classe}">
    <path class="ombre" d="M194 120 199 36h6l5 84z"/>
    <path class="lame" d="M193 120 198 28h4l5 92z"/>
    <path class="arete" d="M200 120V28h2l5 92z"/>
  </g>`;

// Moyeu central qui porte la valeur, et petite fenêtre en bas du cadran.
const moyeu = (unite) => `
  <circle class="moyeu-ombre" cx="200" cy="208" r="92"/>
  <circle class="moyeu-bord" cx="200" cy="200" r="88"/>
  <circle class="moyeu" cx="200" cy="200" r="83"/>
  <text class="valeur" x="200" y="196"></text>
  ${unite}
  <rect class="fenetre" x="122" y="312" width="156" height="50" rx="9"/>
  <text class="valeur-fenetre" x="200" y="339"></text>`;

const degrades = `
  <defs>
    <linearGradient id="g-bord" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f1f2ee"/><stop offset=".45" stop-color="#8b908d"/>
      <stop offset="1" stop-color="#3b403e"/>
    </linearGradient>
    <radialGradient id="g-moyeu" cx=".5" cy=".2" r=".9">
      <stop offset="0" stop-color="#303533"/><stop offset="1" stop-color="#0d0f0e"/>
    </radialGradient>
  </defs>`;

function cadran(hote, contenu) {
  hote.innerHTML = `<svg viewBox="0 0 400 400" aria-hidden="true">${degrades}${contenu}</svg>`;
  return (sel) => hote.querySelector(sel);
}

const tourner = (el, deg) => { el.style.transform = `rotate(${deg.toFixed(2)}deg)`; };

export function creerVitesse(hote) {
  const MAX = 180;
  const q = cadran(hote, graduations(MAX, 30, 10) + aiguille('ivoire') + moyeu('<text class="unite-cadran" x="200" y="246">km/h</text>'));
  return ({ vitesse, distance }) => {
    tourner(q('.aiguille'), angle(vitesse, MAX));
    q('.valeur').textContent = Math.round(vitesse);
    q('.valeur-fenetre').textContent = distance;
    hote.setAttribute('aria-label', `Vitesse ${Math.round(vitesse)} km/h, distance ${distance}`);
  };
}

// Deux aiguilles sur la même échelle : l'écart entre elles est l'économie.
export function creerCout(hote) {
  const ECHELLES = [[6, 1, .5], [10, 2, 1], [15, 3, 1], [20, 5, 1], [30, 5, 1], [50, 10, 2], [100, 20, 5], [200, 50, 10]];
  const q = cadran(hote, `<path class="ecart"/><g class="echelle"></g>${aiguille('electrique')}${aiguille('thermique')}${moyeu('<text class="unite-cadran" x="200" y="224">€ d’écart</text><text class="unite-cadran" x="200" y="250">aux 100 km</text>')}`);
  let echelle = null;
  return ({ thermique, electrique, ecart, co2 }) => {
    const fort = Math.max(thermique, electrique);
    const choisie = ECHELLES.find(([m]) => m >= fort * 1.03) || ECHELLES[ECHELLES.length - 1];
    if (choisie !== echelle) {
      echelle = choisie;
      q('.echelle').innerHTML = graduations(...choisie);
    }
    const [max] = choisie;
    const aTh = angle(thermique, max);
    const aEv = angle(electrique, max);
    tourner(q('.thermique'), aTh);
    tourner(q('.electrique'), aEv);
    q('.ecart').setAttribute('d', arc(173, Math.min(aTh, aEv), Math.max(aTh, aEv)));
    q('.ecart').classList.toggle('perte', electrique > thermique);
    q('.valeur').textContent = ecart;
    q('.valeur-fenetre').textContent = co2;
    hote.setAttribute('aria-label', `Écart de coût ${ecart} € aux 100 km, ${co2} de CO₂ évités`);
  };
}
