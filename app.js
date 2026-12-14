var PIN = localStorage.getItem('crm_pin') || '';
var D = null, ONGLET = '', PERIODE = '7';
var EN_ATTENTE = ['Nouveau','Injoignable','Rappeler'];
var CONFIRMEES = ['Confirmée','Reportée','Expédiée','Livrée','Retournée'];
function groupes() {
  if (D.moi.role === 'Livreur') return {
    alivrer: { titre:'À livrer', statuts:['Confirmée','Reportée','Expédiée'] },
    terminees: { titre:'Terminées', statuts:['Livrée','Retournée'] },
    stats: { titre:'Mes chiffres' }
  };
  return {
    traiter: { titre:'À traiter', statuts:EN_ATTENTE },
    confirmees: { titre:'À livrer', statuts:['Confirmée','Reportée','Expédiée'] },
    terminees: { titre:'Terminées', statuts:['Livrée','Annulée','Retournée','Faux numéro / doublon'] },
    stats: { titre: D.moi.admin ? 'Tableau de bord' : 'Mes chiffres' }
  };
}

var API = window.CRM_API || localStorage.getItem('crm_api') || '';
var invite = null;

function api(corps) {
  return fetch(API, { method: 'POST', body: JSON.stringify(corps) })
    .then(function (r) { return r.json(); })
    .then(function (j) { if (!j.ok) throw new Error(j.erreur); return j.data; });
}
function erreur(m) { var z = document.getElementById('erreur'); z.textContent = m; z.style.display = m ? 'block' : 'none'; }
function appel(fn, args, ok) {
  var corps = fn === 'charger' ? { action: 'charger', pin: args[0] }
    : fn === 'mettreAJour' ? { action: 'maj', pin: args[0], id: args[1], champs: args[2] }
    : { action: 'pub', pin: args[0], pub: args[1] };
  api(corps).then(function (d) { erreur(''); ok(d); }).catch(function (e) {
    if (String(e.message).indexOf('Code incorrect') !== -1) { deconnexion(); return; }
    erreur(navigator.onLine ? e.message : 'Pas de connexion internet. Réessaie dans un instant.');
  });
}
function connexion() {
  if (!window.CRM_API) { API = document.getElementById('serveur').value.trim(); }
  PIN = document.getElementById('pin').value.trim();
  var z = document.getElementById('loginErr');
  if (!API) { z.textContent = "Il manque l'adresse du serveur"; z.style.display = 'block'; return; }
  api({ action: 'charger', pin: PIN }).then(function (d) {
    localStorage.setItem('crm_pin', PIN); if (!window.CRM_API) localStorage.setItem('crm_api', API); demarrer(d);
  }).catch(function (e) { z.textContent = e.message; z.style.display = 'block'; });
}
function deconnexion() { localStorage.removeItem('crm_pin'); location.reload(); }
function recharger() { appel('charger', [PIN], demarrer); }
function demarrer(d) {
  D = d;
  if (!ONGLET || !groupes()[ONGLET]) ONGLET = Object.keys(groupes())[0];
  document.getElementById('login').style.display = 'none';
  document.getElementById('app').style.display = 'block';
  document.getElementById('titre').textContent = (d.boutique || 'CRM') + ' · ' + d.moi.nom;
  dessiner();
}
function installer() { if (invite) { invite.prompt(); invite = null; document.getElementById('installer').style.display = 'none'; } }
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); invite = e; document.getElementById('installer').style.display = 'inline-block'; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
// Nouvelles commandes : actualisation automatique toutes les 2 minutes quand l'appli est ouverte
setInterval(function () { if (D && document.visibilityState === 'visible' && !document.querySelector('textarea:focus, input:focus')) appel('charger', [PIN], function (d) { D = d; dessiner(); }); }, 120000);
function noterPub() {
  var v = function (id) { return document.getElementById(id).value; };
  appel('pub', [PIN, { date: v('pubDate'), produit: v('pubProduit'), plateforme: v('pubPlateforme'), montant: v('pubMontant') }], function (p) { D.pub = p; dessiner(); });
}

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function fcfa(n) { return Math.round(Number(n) || 0).toLocaleString('fr-FR') + ' FCFA'; }
function pct(a, b) { return b ? Math.round(a * 100 / b) + ' %' : '—'; }
function norm(s) { return String(s || '').trim().toLowerCase(); }
function telIntl(t) {
  var x = String(t).replace(/\D/g, ''); if (!x) return '';
  if (x.indexOf('00') === 0) x = x.slice(2);
  return (x.indexOf(D.indicatif) === 0 && x.length > D.indicatif.length + 7) ? x : D.indicatif + x;
}
function lienWa(c) {
  var m = D.message.replace(/\{prenom\}/g, String(c.nom || '').split(' ')[0]).replace(/\{nom\}/g, c.nom || '')
    .replace(/\{produit\}/g, c.produit || '').replace(/\{montant\}/g, (Number(c.montant) || 0).toLocaleString('fr-FR'))
    .replace(/\{closeuse\}/g, c.closeuse || D.moi.nom).replace(/\{boutique\}/g, D.boutique).replace(/\{id\}/g, c.id);
  return 'https://wa.me/' + telIntl(c.tel) + '?text=' + encodeURIComponent(m);
}

function dessiner() {
  var G = groupes();
  var nav = document.getElementById('onglets'); nav.innerHTML = '';
  Object.keys(G).forEach(function (k) {
    var n = k === 'stats' ? '' : ' (' + D.commandes.filter(function (c) { return G[k].statuts.indexOf(c.statut) !== -1; }).length + ')';
    var b = document.createElement('button'); b.textContent = G[k].titre + n;
    if (k === ONGLET) b.className = 'actif';
    b.onclick = function () { ONGLET = k; dessiner(); }; nav.appendChild(b);
  });
  var z = document.getElementById('contenu');
  if (ONGLET === 'stats') { z.innerHTML = stats(); return; }
  var liste = D.commandes.filter(function (c) { return G[ONGLET].statuts.indexOf(c.statut) !== -1; });
  if (D.moi.role === 'Livreur') liste.sort(function (a, b) { return (a.livraisonPrevue + a.heure).localeCompare(b.livraisonPrevue + b.heure); });
  z.innerHTML = liste.length ? liste.map(carte).join('') : '<div class="vide">Rien ici pour le moment 👌</div>';
}

function options(liste, val, vide) {
  return (vide ? '<option value="">' + vide + '</option>' : '') + liste.map(function (s) {
    return '<option' + (s === val ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('');
}

function carte(c) {
  var id = esc(c.id), livreur = D.moi.role === 'Livreur';
  var statuts = D.statuts.indexOf(c.statut) === -1 ? [c.statut].concat(D.statuts) : D.statuts;
  var on = function (champ, silencieux) { return 'onchange="maj(\'' + id + '\',{' + champ + ':this.value}' + (silencieux ? ',true' : '') + ')"'; };
  var h = '<div class="carte">' +
    '<div class="ligne"><b>' + esc(c.nom) + '</b><span class="badge">' + esc(c.statut) + '</span></div>' +
    '<div class="ligne"><span>' + esc(c.produit) + ' × ' + esc(c.qte) + '</span><b>' + fcfa(c.montant) + '</b></div>' +
    '<div class="petit">📍 ' + esc(c.ville) + ' · ' + esc(c.adresse) + '</div>' +
    (c.livraisonPrevue || c.heure ? '<div class="petit">🚚 ' + esc(c.livraisonPrevue) + ' ' + esc(c.heure) + (c.livreur && !livreur ? ' · ' + esc(c.livreur) : '') + '</div>' : '') +
    '<div class="petit">' + esc(c.tel) + ' · ' + id + ' · ' + esc(new Date(c.date).toLocaleString('fr-FR')) +
      (livreur ? '' : ' · ' + esc(c.appels || 0) + ' appel(s)') + (D.moi.admin ? ' · ' + esc(c.closeuse) : '') + '</div>' +
    '<div class="actions">' +
      '<a class="appel" href="tel:+' + telIntl(c.tel) + '" onclick="maj(\'' + id + '\',{appel:true},true)">📞 Appeler</a>' +
      '<a class="wa" target="_blank" href="' + esc(lienWa(c)) + '">💬 WhatsApp</a>' +
    '</div>' +
    '<select ' + on('statut') + '>' + options(statuts, c.statut) + '</select>';
  if (D.moi.admin) h += '<select ' + on('closeuse') + '>' + options(D.closeuses, c.closeuse, 'Closeuse…') + '</select>';
  if (!livreur) {
    h += '<details' + (c.statut === 'Confirmée' && !c.livreur ? ' open' : '') + '><summary>Bon de commande (ville, heure, livreur)</summary>' +
      '<input placeholder="Ville / quartier" value="' + esc(c.ville) + '" ' + on('ville', true) + '>' +
      '<input placeholder="Adresse précise / repère" value="' + esc(c.adresse) + '" ' + on('adresse', true) + '>' +
      '<input type="date" value="' + esc(c.livraisonPrevue) + '" ' + on('livraisonPrevue', true) + '>' +
      '<input placeholder="Heure de livraison (ex. 14h-16h)" value="' + esc(c.heure) + '" ' + on('heure', true) + '>' +
      '<select ' + on('livreur') + '>' + options(D.livreurs, c.livreur, 'Livreur…') + '</select>';
  } else {
    h += '<details><summary>Note</summary>';
  }
  h += '<textarea rows="2" placeholder="Note" ' + on('note', true) + '>' + esc(c.note) + '</textarea>' +
    (c.statut === 'Livrée' && D.moi.admin ? '<div class="petit">Meta : ' + esc(c.meta) + ' · Cadeau jour J : ' + esc(c.cadeau) + '</div>' : '') +
    '</details></div>';
  return h;
}

function maj(id, champs, silencieux) {
  appel('mettreAJour', [PIN, id, champs], function (nv) {
    D.commandes = D.commandes.map(function (c) { return c.id === nv.id ? nv : c; });
    if (!silencieux) dessiner();
  });
}

function calc(l) {
  var traitees = l.filter(function (c) { return EN_ATTENTE.indexOf(c.statut) === -1; });
  var conf = l.filter(function (c) { return CONFIRMEES.indexOf(c.statut) !== -1; });
  var liv = l.filter(function (c) { return c.statut === 'Livrée'; });
  var ret = l.filter(function (c) { return c.statut === 'Retournée'; });
  var somme = function (a, f) { return a.reduce(function (s, c) { return s + (Number(f(c)) || 0); }, 0); };
  return { total:l.length, traitees:traitees.length, conf:conf.length, liv:liv, ret:ret,
    ca: somme(liv, function (c) { return c.montant; }), appels: somme(l, function (c) { return c.appels; }),
    tConf: pct(conf.length, traitees.length), tLiv: pct(liv.length, liv.length + ret.length) };
}

function tableau(titre, entetes, lignes) {
  return '<div class="carte"><b>' + titre + '</b><div style="overflow-x:auto"><table><tr>' +
    entetes.map(function (e, i) { return '<th' + (i ? ' class="n"' : '') + '>' + e + '</th>'; }).join('') + '</tr>' +
    lignes.map(function (l) { return '<tr>' + l.map(function (v, i) { return '<td' + (i ? ' class="n"' : '') + '>' + v + '</td>'; }).join('') + '</tr>'; }).join('') +
    '</table></div></div>';
}

function stats() {
  var depuis = PERIODE === 'tout' ? 0 : Date.now() - Number(PERIODE) * 86400000;
  if (PERIODE === '1') { var d0 = new Date(); d0.setHours(0,0,0,0); depuis = d0.getTime(); }
  var dansPeriode = function (iso) { var t = new Date(iso).getTime(); return isNaN(t) || t >= depuis; };
  var cs = D.commandes.filter(function (c) { return dansPeriode(c.date); });
  var g = calc(cs);
  var per = ['1','7','30','tout'].map(function (p) {
    return '<button class="' + (p === PERIODE ? 'actif' : '') + '" onclick="PERIODE=\'' + p + '\';dessiner()">' +
      {'1':"Aujourd'hui",'7':'7 jours','30':'30 jours','tout':'Tout'}[p] + '</button>';
  }).join(' ');
  var kpi = function (t, v, s) { return '<div class="carte kpi"><div class="petit">' + t + '</div><div class="val">' + v + '</div>' + (s ? '<div class="petit">' + s + '</div>' : '') + '</div>'; };
  var h = '<nav style="position:static;padding:0 0 12px;border:0;background:none">' + per + '</nav>';

  if (D.moi.role === 'Livreur') {
    return h + '<div class="grille">' + kpi('Colis assignés', g.total) + kpi('Livrés', g.liv.length) +
      kpi('Retours', g.ret.length) + kpi('Taux de livraison', g.tLiv) + kpi('Encaissé', fcfa(g.ca)) + '</div>';
  }
  h += '<div class="grille">' + kpi('Commandes', g.total) + kpi('Taux de confirmation', g.tConf, g.conf + ' / ' + g.traitees + ' traitées') +
    kpi('Taux de livraison', g.tLiv, g.liv.length + ' livrées, ' + g.ret.length + ' retours') + kpi('CA livré', fcfa(g.ca)) +
    kpi('Appels passés', g.appels) + kpi('Cadeaux jour J', g.liv.filter(function (c) { return c.cadeau === 'OUI'; }).length);
  if (!D.moi.admin) return h + '</div>';

  // Rentabilité
  var P = {}; D.produits.forEach(function (p) { P[norm(p.produit)] = p; });
  var pubs = D.pub.filter(function (p) { return dansPeriode(p.date); });
  var pubTotal = pubs.reduce(function (s, p) { return s + p.montant; }, 0);
  var coutMarch = g.liv.reduce(function (s, c) { var p = P[norm(c.produit)]; return s + (p ? p.cout * (Number(c.qte) || 1) : 0); }, 0);
  var fraisLiv = g.liv.concat(g.ret).reduce(function (s, c) { var p = P[norm(c.produit)]; return s + (p ? p.livraison : 0); }, 0);
  var benef = g.ca - coutMarch - fraisLiv - pubTotal;
  h += kpi('Dépenses pub', fcfa(pubTotal)) + kpi('Coût pub par livraison', g.liv.length ? fcfa(pubTotal / g.liv.length) : '—') +
    kpi('Bénéfice net', fcfa(benef), 'CA livré − marchandise − livraison − pub') + '</div>';

  h += '<div class="carte"><b>Noter une dépense pub</b><div class="formpub">' +
    '<input id="pubDate" type="date" value="' + new Date().toISOString().slice(0, 10) + '">' +
    '<input id="pubMontant" type="number" inputmode="numeric" placeholder="Montant FCFA">' +
    '<select id="pubProduit">' + options(D.produits.map(function (p) { return p.produit; }), '') + '</select>' +
    '<select id="pubPlateforme">' + options(['Facebook', 'TikTok', 'Autre'], 'Facebook') + '</select>' +
    '<button onclick="noterPub()">Ajouter</button></div></div>';
  h += tableau('Par closeuse', ['Closeuse','Cmd','Confirm.','Livr.','CA livré'],
    D.closeuses.map(function (n) { var x = calc(cs.filter(function (c) { return c.closeuse === n; }));
      return [esc(n), x.total, x.tConf, x.tLiv, fcfa(x.ca)]; }));
  h += tableau('Par livreur', ['Livreur','Colis','Livrés','Retours','Taux','Encaissé'],
    D.livreurs.map(function (n) { var x = calc(cs.filter(function (c) { return c.livreur === n; }));
      return [esc(n), x.conf, x.liv.length, x.ret.length, x.tLiv, fcfa(x.ca)]; }));

  var grouper = function (cle) { var o = {}; cs.forEach(function (c) { var k = String(c[cle] || '—').trim() || '—'; (o[k] = o[k] || []).push(c); }); return o; };
  var parProduit = grouper('produit');
  h += tableau('Par produit', ['Produit','Cmd','Confirm.','Livr.','CA livré','Pub','Bénéfice'],
    Object.keys(parProduit).map(function (k) {
      var x = calc(parProduit[k]), p = P[norm(k)] || { cout:0, livraison:0 };
      var pb = pubs.filter(function (q) { return norm(q.produit) === norm(k); }).reduce(function (s, q) { return s + q.montant; }, 0);
      var b = x.ca - x.liv.reduce(function (s, c) { return s + p.cout * (Number(c.qte) || 1); }, 0) - (x.liv.length + x.ret.length) * p.livraison - pb;
      return [esc(k), x.total, x.tConf, x.tLiv, fcfa(x.ca), fcfa(pb), fcfa(b)]; }));
  var parVille = grouper('ville');
  h += tableau('Par marché (ville)', ['Ville','Cmd','Confirm.','Livr.','CA livré'],
    Object.keys(parVille).sort(function (a, b) { return parVille[b].length - parVille[a].length; }).map(function (k) {
      var x = calc(parVille[k]); return [esc(k), x.total, x.tConf, x.tLiv, fcfa(x.ca)]; }));

  // Stock : toujours sur tout l'historique
  h += tableau('Stock (tout l\'historique)', ['Produit','Reçu','Livré','En route','Restant'],
    D.produits.map(function (p) {
      var qte = function (sts) { return D.commandes.filter(function (c) { return norm(c.produit) === norm(p.produit) && sts.indexOf(c.statut) !== -1; })
        .reduce(function (s, c) { return s + (Number(c.qte) || 1); }, 0); };
      var livre = qte(['Livrée']), route = qte(['Expédiée']), reste = p.stock - livre - route;
      return [esc(p.produit), p.stock, livre, route, (p.alerte && reste <= p.alerte ? '⚠️ ' : '') + reste]; }));
  return h;
}

if (window.CRM_API) document.getElementById('blocServeur').style.display = 'none';
else document.getElementById('serveur').value = API;
if (PIN && API) { appel('charger', [PIN], demarrer); }
