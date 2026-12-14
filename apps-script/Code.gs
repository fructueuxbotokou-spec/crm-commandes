/**
 * CRM COD — commandes, closeuses, livreurs, stock, pub, rentabilité, livraisons -> Meta.
 * À coller dans le Google Sheet : Extensions > Apps Script > Code.gs
 * 1) Lancer installer()  2) Remplir Config, Equipe, Produits (et Pub chaque jour)
 * 3) Déployer > Nouveau déploiement > Application Web
 *    (Exécuter en tant que : moi ; Accès : tout le monde)
 */

var ONGLET_CRM = 'CRM';
var ONGLET_CONFIG = 'Config';
var ONGLET_EQUIPE = 'Equipe';
var ONGLET_PRODUITS = 'Produits';
var ONGLET_PUB = 'Pub';
var ONGLET_JOURNAL = 'Journal';

var COLONNES = [
  'ID commande', 'Date commande', 'Nom', 'Téléphone', 'Pays', 'Ville', 'Adresse',
  'Produit', 'Quantité', 'Montant', 'Statut', 'Closeuse', 'Nb appels',
  'Dernier appel', 'Date confirmation', 'Date livraison prévue', 'Heure livraison',
  'Livreur', 'Date livraison', 'Cadeau (livré le jour J)', 'Note', 'Envoyé à Meta'
];

var STATUTS = [
  'Nouveau', 'Injoignable', 'Rappeler', 'Confirmée', 'Reportée',
  'Annulée', 'Expédiée', 'Livrée', 'Retournée', 'Faux numéro / doublon'
];
var STATUTS_LIVREUR = ['Expédiée', 'Reportée', 'Livrée', 'Retournée'];

var CONFIG_DEFAUT = [
  ['Clé', 'Valeur', 'Explication'],
  ['ONGLET_EASYSELL', 'EasySell', "Nom de l'onglet où Easy Sell COD écrit les commandes"],
  ['INDICATIF_PAYS', '229', "Indicatif ajouté aux numéros locaux (229 Bénin, 225 Côte d'Ivoire, 221 Sénégal)"],
  ['CODE_PAYS', 'bj', 'Code pays en 2 lettres minuscules, envoyé à Meta et mis dans la colonne Pays'],
  ['DEVISE', 'XOF', 'Devise envoyée à Meta'],
  ['META_PIXEL_ID', '', 'ID du pixel / jeu de données Meta'],
  ['META_TOKEN', '', "Jeton d'accès Conversions API (Gestionnaire d'événements > Paramètres)"],
  ['META_EVENT', 'Purchase', "Nom de l'événement envoyé à la livraison"],
  ['META_TEST_CODE', '', 'Code de test Meta (laisser vide en production)'],
  ['CLE_WEBHOOK', '', "Clé secrète pour que n8n / Easy Sell envoie les commandes directement (invente un long mot de passe)"],
  ['PIN_ADMIN', '0000', "Code d'accès du patron (à changer !)"],
  ['NOM_BOUTIQUE', 'Ma boutique', 'Nom affiché dans les messages WhatsApp'],
  ['MESSAGE_WHATSAPP', "Bonjour {prenom} 👋 Ici {closeuse} de {boutique}. Nous avons bien reçu votre commande de {produit} ({montant} FCFA). Je vais vous appeler très vite sur ce numéro pour la confirmer. 🎁 Si la livraison se fait aujourd'hui, un cadeau vous attend !", 'Message pré-rempli. Variables : {prenom} {nom} {produit} {montant} {closeuse} {boutique} {id}'],
  ['MESSAGE_LIVREUR', 'Bonjour {prenom}, je suis le livreur de {boutique}. Je suis en route avec votre {produit} ({montant} FCFA). Je vous appelle à mon arrivée.', 'Message WhatsApp pré-rempli du livreur'],
  ['CORRESPONDANCE', 'id=order id|numéro de commande|commande|order;date=date|created;nom=nom complet|full name|nom|name;tel=téléphone|telephone|phone|tel;ville=ville|city;adresse=adresse|address;produit=produit|product;qte=quantité|quantity|qty;montant=total|montant|price|prix', 'Mots-clés pour reconnaître les colonnes Easy Sell (ne toucher que si la synchro rate une colonne)']
];

/* ---------------- Installation ---------------- */

function creerOnglet_(ss, nom, lignes, colTexte) {
  var sh = ss.getSheetByName(nom) || ss.insertSheet(nom);
  if (sh.getLastRow() === 0) {
    if (colTexte) sh.getRange(1, colTexte, 500, 1).setNumberFormat('@'); // codes PIN en texte
    sh.getRange(1, 1, lignes.length, lignes[0].length).setValues(lignes);
    sh.getRange(1, 1, 1, lignes[0].length).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function installer() {
  var ss = SpreadsheetApp.getActive();
  var crm = ss.getSheetByName(ONGLET_CRM) || ss.insertSheet(ONGLET_CRM);
  if (crm.getLastRow() === 0) {
    crm.getRange(1, 1, 1, COLONNES.length).setValues([COLONNES])
      .setFontWeight('bold').setBackground('#1f2937').setFontColor('#ffffff');
    crm.setFrozenRows(1);
    var regle = SpreadsheetApp.newDataValidation().requireValueInList(STATUTS, true).build();
    crm.getRange(2, col_('Statut'), 3000, 1).setDataValidation(regle);
  }
  var conf = creerOnglet_(ss, ONGLET_CONFIG, CONFIG_DEFAUT, 2);
  conf.setColumnWidth(2, 380).setColumnWidth(3, 420);
  creerOnglet_(ss, ONGLET_EQUIPE, [
    ['Nom', 'Rôle (Closeuse/Livreur)', 'PIN', 'WhatsApp', 'Active (OUI/NON)'],
    ['Closeuse 1', 'Closeuse', '1234', '', 'OUI'],
    ['Livreur 1', 'Livreur', '5678', '', 'OUI']
  ], 3);
  creerOnglet_(ss, ONGLET_PRODUITS, [
    ['Produit (même nom que sur la boutique)', "Coût d'achat unitaire", 'Frais de livraison par colis', 'Stock reçu (total)', 'Alerte stock bas'],
    ['Exemple produit', 5000, 1000, 100, 10]
  ]);
  creerOnglet_(ss, ONGLET_PUB, [
    ['Date', 'Produit', 'Plateforme', 'Montant dépensé (FCFA)'],
    [new Date(), 'Exemple produit', 'Facebook', 0]
  ]);
  creerOnglet_(ss, ONGLET_JOURNAL, [['Quand', 'Qui', 'Commande', 'Action', 'Détail']]);
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'synchroniser') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('synchroniser').timeBased().everyMinutes(5).create();
  synchroniser();
}

/* ---------------- Outils ---------------- */

function col_(nom) { return COLONNES.indexOf(nom) + 1; }

function config_() {
  // getDisplayValues : garde les zéros devant (un code 0000 reste 0000)
  var vals = SpreadsheetApp.getActive().getSheetByName(ONGLET_CONFIG).getDataRange().getDisplayValues();
  var c = {};
  vals.slice(1).forEach(function (r) { if (r[0]) c[String(r[0]).trim()] = String(r[1]).trim(); });
  return c;
}

function equipe_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(ONGLET_EQUIPE);
  var pins = sh.getDataRange().getDisplayValues();
  return sh.getDataRange().getValues().slice(1)
    .map(function (r, i) {
      return { nom: String(r[0]).trim(),
               role: /livr/i.test(String(r[1])) ? 'Livreur' : 'Closeuse',
               pin: String(pins[i + 1][2]).trim(), whatsapp: String(r[3]),
               active: String(r[4]).toUpperCase() !== 'NON' };
    }).filter(function (x) { return x.nom; });
}

function produits_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(ONGLET_PRODUITS);
  return sh.getDataRange().getValues().slice(1).filter(function (r) { return r[0]; })
    .map(function (r) {
      return { produit: String(r[0]).trim(), cout: Number(r[1]) || 0, livraison: Number(r[2]) || 0,
               stock: Number(r[3]) || 0, alerte: Number(r[4]) || 0 };
    });
}

function pub_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(ONGLET_PUB);
  return sh.getDataRange().getValues().slice(1).filter(function (r) { return r[0] && r[3]; })
    .map(function (r) {
      var d = r[0] instanceof Date ? r[0] : new Date(r[0]);
      return { date: isNaN(d) ? '' : d.toISOString(), produit: String(r[1]).trim(),
               plateforme: String(r[2]), montant: Number(r[3]) || 0 };
    });
}

function journal_(qui, id, action, detail) {
  SpreadsheetApp.getActive().getSheetByName(ONGLET_JOURNAL)
    .appendRow([new Date(), qui, id, action, detail || '']);
}

function normaliserTel_(tel, indicatif) {
  var t = String(tel || '').replace(/\D/g, '');
  if (!t) return '';
  if (t.indexOf('00') === 0) t = t.slice(2);
  if (t.indexOf(indicatif) === 0 && t.length > indicatif.length + 7) return t;
  return indicatif + t;
}

function sha256_(s) {
  if (!s) return undefined;
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + (x & 0xff).toString(16)).slice(-2); }).join('');
}

function sansAccents_(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
}

function jourIso_(d) {
  if (!(d instanceof Date)) d = d ? new Date(d) : null;
  return d && !isNaN(d) ? Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd') : '';
}

/* ---------------- Synchro Easy Sell -> CRM ---------------- */

function synchroniser() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return 0;
  try {
    var ss = SpreadsheetApp.getActive();
    var c = config_();
    var src = ss.getSheetByName(c.ONGLET_EASYSELL || 'EasySell');
    if (!src || src.getLastRow() < 2) return 0;
    var data = src.getDataRange().getValues();
    var entetes = data[0].map(function (h) { return String(h).toLowerCase().trim(); });

    var idx = {};
    String(c.CORRESPONDANCE).split(';').forEach(function (p) {
      var kv = p.split('=');
      var mots = kv[1].split('|');
      // 1er passage : nom de colonne exact ; 2e passage : contient le mot-clé
      for (var m = 0; m < mots.length && idx[kv[0]] === undefined; m++) {
        var e = entetes.indexOf(mots[m]);
        if (e !== -1) idx[kv[0]] = e;
      }
      for (m = 0; m < mots.length && idx[kv[0]] === undefined; m++) {
        for (var i = 0; i < entetes.length; i++) {
          if (entetes[i].indexOf(mots[m]) !== -1) { idx[kv[0]] = i; break; }
        }
      }
    });

    var v = function (r, k) { return idx[k] === undefined ? '' : r[idx[k]]; };
    var cmds = [];
    data.slice(1).forEach(function (r, n) {
      if (!r.join('')) return;
      cmds.push({ id: v(r, 'id') || ('L' + (n + 2)), date: v(r, 'date'), nom: v(r, 'nom'), tel: v(r, 'tel'),
                  ville: v(r, 'ville'), adresse: v(r, 'adresse'), produit: v(r, 'produit'),
                  qte: v(r, 'qte'), montant: v(r, 'montant') });
    });
    return ajouterCommandes_(cmds, c);
  } finally {
    lock.releaseLock();
  }
}

/** Ajoute les commandes pas encore dans le CRM et les attribue aux closeuses (chacune son tour). */
function ajouterCommandes_(cmds, c) {
  var crm = SpreadsheetApp.getActive().getSheetByName(ONGLET_CRM);
  var existants = {};
  if (crm.getLastRow() > 1) {
    crm.getRange(2, 1, crm.getLastRow() - 1, 1).getValues()
      .forEach(function (r) { existants[String(r[0])] = true; });
  }
  var actives = equipe_().filter(function (x) { return x.active && x.role === 'Closeuse'; });
  var props = PropertiesService.getScriptProperties();
  var tour = Number(props.getProperty('tour') || 0);
  var nouvelles = [];
  cmds.forEach(function (o) {
    var id = String(o.id || '').trim();
    if (!id || existants[id]) return;
    existants[id] = true;
    var ligne = COLONNES.map(function () { return ''; });
    var put = function (nom, val) { ligne[col_(nom) - 1] = val; };
    var d = o.date ? new Date(o.date) : new Date();
    put('ID commande', id);
    put('Date commande', isNaN(d) ? (o.date || new Date()) : d);
    put('Nom', o.nom || '');
    put('Téléphone', "'" + String(o.tel || ''));
    put('Pays', (c.CODE_PAYS || 'bj').toUpperCase());
    put('Ville', o.ville || '');
    put('Adresse', o.adresse || '');
    put('Produit', o.produit || '');
    put('Quantité', Number(o.qte) || 1);
    put('Montant', Number(String(o.montant || '').replace(/[^\d.]/g, '')) || 0);
    put('Statut', 'Nouveau');
    put('Closeuse', actives.length ? actives[tour++ % actives.length].nom : '');
    put('Nb appels', 0);
    put('Envoyé à Meta', 'NON');
    nouvelles.push(ligne);
  });
  if (nouvelles.length) {
    crm.getRange(crm.getLastRow() + 1, 1, nouvelles.length, COLONNES.length).setValues(nouvelles);
    props.setProperty('tour', String(tour));
  }
  return nouvelles.length;
}

/* ---------------- Meta Conversions API ---------------- */

function envoyerLivraisonMeta_(cmd, c) {
  if (!c.META_PIXEL_ID || !c.META_TOKEN) return 'Config Meta manquante';
  var morceaux = String(cmd.nom || '').trim().split(/\s+/);
  var tel = normaliserTel_(cmd.tel, c.INDICATIF_PAYS || '229');
  var evt = {
    event_name: c.META_EVENT || 'Purchase',
    event_time: Math.floor(Date.now() / 1000),
    event_id: 'livraison-' + cmd.id,
    action_source: 'system_generated',
    user_data: {
      ph: [sha256_(tel)],
      fn: [sha256_(sansAccents_(morceaux[0]))],
      ln: morceaux.length > 1 ? [sha256_(sansAccents_(morceaux.slice(1).join('')))] : undefined,
      ct: cmd.ville ? [sha256_(sansAccents_(cmd.ville))] : undefined,
      country: [sha256_((c.CODE_PAYS || 'bj').toLowerCase())],
      external_id: [sha256_(String(cmd.id))]
    },
    custom_data: {
      currency: c.DEVISE || 'XOF',
      value: Number(cmd.montant) || 0,
      order_id: String(cmd.id),
      content_name: String(cmd.produit || ''),
      num_items: Number(cmd.qte) || 1,
      delivery_category: 'home_delivery'
    }
  };
  var corps = { data: [evt] };
  if (c.META_TEST_CODE) corps.test_event_code = c.META_TEST_CODE;
  var rep = UrlFetchApp.fetch('https://graph.facebook.com/v21.0/' + c.META_PIXEL_ID +
    '/events?access_token=' + encodeURIComponent(c.META_TOKEN), {
    method: 'post', contentType: 'application/json',
    payload: JSON.stringify(corps), muteHttpExceptions: true
  });
  return rep.getResponseCode() === 200 ? 'OUI' : 'ERREUR ' + rep.getContentText().slice(0, 200);
}

/** Renvoie à Meta les livraisons pas encore envoyées. */
function renvoyerLivraisonsMeta() {
  var sh = SpreadsheetApp.getActive().getSheetByName(ONGLET_CRM);
  var c = config_();
  var lignes = sh.getDataRange().getValues();
  for (var i = 1; i < lignes.length; i++) {
    var r = lignes[i];
    if (r[col_('Statut') - 1] === 'Livrée' && String(r[col_('Envoyé à Meta') - 1]).indexOf('OUI') !== 0) {
      sh.getRange(i + 1, col_('Envoyé à Meta')).setValue(envoyerLivraisonMeta_(ligneVersObjet_(r), c));
    }
  }
}

/* ---------------- Application web ---------------- */

/**
 * API JSON utilisée par l'appli installable (dossier crm-app) et par n8n.
 * Corps : {"action":"charger"|"maj"|"pub"|"commande", ...}
 */
function doPost(e) {
  var rep;
  try {
    var q = JSON.parse(e.postData.contents || '{}');
    if (q.action === 'charger') rep = charger(q.pin);
    else if (q.action === 'maj') rep = mettreAJour(q.pin, q.id, q.champs || {});
    else if (q.action === 'pub') rep = ajouterPub(q.pin, q.pub || {});
    else if (q.action === 'commande') rep = recevoirCommande_(q);
    else throw new Error('Action inconnue');
    rep = { ok: true, data: rep };
  } catch (err) {
    rep = { ok: false, erreur: String(err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(rep)).setMimeType(ContentService.MimeType.JSON);
}

/** Webhook n8n / Easy Sell : {"action":"commande","cle":"...","commandes":[{id,date,nom,tel,ville,adresse,produit,qte,montant}]} */
function recevoirCommande_(q) {
  var c = config_();
  if (!c.CLE_WEBHOOK || q.cle !== c.CLE_WEBHOOK) throw new Error('Clé webhook incorrecte');
  var liste = q.commandes || [q.commande || q];
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return { ajoutees: ajouterCommandes_(liste, c) }; } finally { lock.releaseLock(); }
}

/** Le patron note une dépense pub depuis l'appli. */
function ajouterPub(pin, p) {
  var u = identifier_(pin);
  if (!u.admin) throw new Error('Réservé au patron');
  var montant = Number(p.montant) || 0;
  if (montant <= 0) throw new Error('Montant invalide');
  SpreadsheetApp.getActive().getSheetByName(ONGLET_PUB)
    .appendRow([p.date ? new Date(p.date + 'T12:00:00') : new Date(), p.produit || '', p.plateforme || 'Facebook', montant]);
  return pub_();
}

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('CRM commandes')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function identifier_(pin) {
  var c = config_();
  if (String(pin) === String(c.PIN_ADMIN)) return { nom: 'Admin', role: 'Admin', admin: true };
  var u = equipe_().filter(function (x) { return x.pin === String(pin) && x.active; })[0];
  if (!u) throw new Error('Code incorrect');
  return { nom: u.nom, role: u.role, admin: false };
}

function ligneVersObjet_(r) {
  var g = function (n) { return r[col_(n) - 1]; };
  var iso = function (d) { return d instanceof Date ? d.toISOString() : String(d || ''); };
  return {
    id: String(g('ID commande')), date: iso(g('Date commande')),
    nom: g('Nom'), tel: String(g('Téléphone')), pays: g('Pays'), ville: g('Ville'), adresse: g('Adresse'),
    produit: g('Produit'), qte: g('Quantité'), montant: g('Montant'), statut: g('Statut'),
    closeuse: g('Closeuse'), appels: g('Nb appels'), note: g('Note'),
    confirmee: iso(g('Date confirmation')),
    livraisonPrevue: jourIso_(g('Date livraison prévue')), heure: String(g('Heure livraison') || ''),
    livreur: g('Livreur'), livree: iso(g('Date livraison')),
    cadeau: g('Cadeau (livré le jour J)'), meta: String(g('Envoyé à Meta'))
  };
}

function visible_(u, o) {
  if (u.admin) return true;
  if (u.role === 'Livreur') return o.livreur === u.nom && ['Confirmée', 'Reportée', 'Expédiée', 'Livrée', 'Retournée'].indexOf(o.statut) !== -1;
  return o.closeuse === u.nom;
}

function charger(pin) {
  var u = identifier_(pin);
  synchroniser();
  var c = config_();
  var sh = SpreadsheetApp.getActive().getSheetByName(ONGLET_CRM);
  var lignes = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, COLONNES.length).getValues() : [];
  var cmds = lignes.map(ligneVersObjet_).filter(function (o) { return o.id && visible_(u, o); });
  var eq = equipe_().filter(function (x) { return x.active; });
  return {
    moi: u, statuts: u.role === 'Livreur' ? STATUTS_LIVREUR : STATUTS, commandes: cmds.reverse(),
    closeuses: eq.filter(function (x) { return x.role === 'Closeuse'; }).map(function (x) { return x.nom; }),
    livreurs: eq.filter(function (x) { return x.role === 'Livreur'; }).map(function (x) { return x.nom; }),
    produits: u.admin ? produits_() : [], pub: u.admin ? pub_() : [],
    indicatif: c.INDICATIF_PAYS || '229', boutique: c.NOM_BOUTIQUE || '',
    message: u.role === 'Livreur' ? (c.MESSAGE_LIVREUR || '') : (c.MESSAGE_WHATSAPP || '')
  };
}

function mettreAJour(pin, id, champs) {
  var u = identifier_(pin);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = SpreadsheetApp.getActive().getSheetByName(ONGLET_CRM);
    var ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); });
    var pos = ids.indexOf(String(id));
    if (pos === -1) throw new Error('Commande introuvable');
    var ligne = pos + 2;
    var r = sh.getRange(ligne, 1, 1, COLONNES.length).getValues()[0];
    if (!visible_(u, ligneVersObjet_(r))) throw new Error("Cette commande n'est pas à toi");
    var set = function (n, val) { sh.getRange(ligne, col_(n)).setValue(val); r[col_(n) - 1] = val; };
    var maintenant = new Date();
    var ancien = r[col_('Statut') - 1];

    if (champs.appel) {
      set('Nb appels', (Number(r[col_('Nb appels') - 1]) || 0) + 1);
      set('Dernier appel', maintenant);
    }
    if (champs.note !== undefined) set('Note', champs.note);
    if (u.role !== 'Livreur') {
      if (champs.ville !== undefined) set('Ville', champs.ville);
      if (champs.adresse !== undefined) set('Adresse', champs.adresse);
      if (champs.heure !== undefined) set('Heure livraison', champs.heure);
      if (champs.livreur !== undefined) set('Livreur', champs.livreur);
      if (champs.livraisonPrevue) set('Date livraison prévue', new Date(champs.livraisonPrevue + 'T12:00:00'));
    }
    if (u.admin && champs.closeuse) set('Closeuse', champs.closeuse);

    var info = '';
    if (champs.statut && champs.statut !== ancien) {
      var permis = u.role === 'Livreur' ? STATUTS_LIVREUR : STATUTS;
      if (permis.indexOf(champs.statut) === -1) throw new Error('Statut non autorisé');
      set('Statut', champs.statut);
      if (champs.statut === 'Confirmée' && !r[col_('Date confirmation') - 1]) set('Date confirmation', maintenant);
      if (champs.statut === 'Livrée') {
        set('Date livraison', maintenant);
        set('Cadeau (livré le jour J)', jourIso_(r[col_('Date commande') - 1]) === jourIso_(maintenant) ? 'OUI' : 'NON');
        if (String(r[col_('Envoyé à Meta') - 1]).indexOf('OUI') !== 0) {
          info = envoyerLivraisonMeta_(ligneVersObjet_(r), config_());
          set('Envoyé à Meta', info);
        }
      }
    }
    journal_(u.nom, id, champs.statut ? 'Statut : ' + ancien + ' → ' + champs.statut : (champs.appel ? 'Appel' : 'Modification'), info);
    return ligneVersObjet_(r);
  } finally {
    lock.releaseLock();
  }
}
