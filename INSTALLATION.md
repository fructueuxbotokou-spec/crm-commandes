# Installer le CRM commandes (gratuit, Google Sheets)

Fichier Google : « CRM Commandes COD » dans ton Drive
https://docs.google.com/spreadsheets/d/1AaysU59iFZ2wSnbROuoTqOIdIKKvlOpQh_xyyZFqQS0/edit

## 1. Coller le code (5 min, sur ordinateur)
1. Ouvre le Sheet > menu **Extensions > Apps Script**.
2. Remplace tout le contenu de `Code.gs` par le fichier `crm/Code.gs`.
3. Clique **+ > HTML**, nomme-le `Index` (sans .html), colle `crm/Index.html`.
4. Enregistre, choisis la fonction **installer** en haut, clique **Exécuter**, accepte les autorisations Google.
   Ça crée les onglets CRM, Config, Equipe, Produits, Pub, Journal et une synchro toutes les 5 min.

## 2. Régler
- Onglet **Equipe** : une ligne par personne (nom, rôle Closeuse ou Livreur, code PIN, WhatsApp, OUI).
- Onglet **Produits** : nom exact du produit sur la boutique, coût d'achat, frais de livraison par colis, stock reçu (à augmenter à chaque arrivage), seuil d'alerte.
- Onglet **Pub** : une ligne par jour et par produit avec ce que tu as dépensé en pub (en FCFA).
- Onglet **Config** : change `PIN_ADMIN`, mets `NOM_BOUTIQUE`, l'indicatif pays, et le message WhatsApp si tu veux.
- Pour Meta : `META_PIXEL_ID` et `META_TOKEN` (Gestionnaire d'événements > ton pixel > Paramètres > API Conversions > Générer un jeton d'accès).
  Pour tester, mets un code dans `META_TEST_CODE` (onglet « Tester les événements »), puis vide-le.

## 3. Mettre l'interface en ligne
**Déployer > Nouveau déploiement > Application Web** ; Exécuter en tant que : **moi** ; Accès : **Tout le monde**.
Tu obtiens un lien. La closeuse l'ouvre sur son téléphone (ajoute-le à l'écran d'accueil) et entre son PIN.
Chaque closeuse ne voit que ses commandes, chaque livreur ne voit que les colis qu'on lui a attribués (avec date, heure, adresse, boutons Appeler et WhatsApp, et Livré / Retourné / Reporté).
Toi, avec le PIN admin, tu vois tout et le tableau de bord complet.

## 4. Brancher Easy Sell COD
Dans Easy Sell > Google Sheets, connecte ce même fichier et fais écrire les commandes dans un onglet nommé **EasySell**.
Le CRM recopie chaque nouvelle commande dans l'onglet CRM et l'attribue à une closeuse (chacune son tour).

## Ce que fait l'interface
- Onglets À traiter / À livrer / Terminées / Tableau de bord.
- Bouton 📞 Appeler (compte les appels) et 💬 WhatsApp (message pré-rempli : commande reçue, appel à venir, cadeau si livré aujourd'hui).
- Quand une commande passe en **Livrée** : date enregistrée, case « cadeau jour J » remplie, et l'événement d'achat est envoyé à Meta (API Conversions), une seule fois par commande.
- La closeuse remplit le bon de commande dans la fiche (ville, adresse, date et heure de livraison, livreur) : plus besoin de captures d'écran.
- Tableau de bord : commandes, taux de confirmation, taux de livraison, CA livré, appels, cadeaux jour J, dépenses pub, coût pub par livraison, bénéfice net ; puis le détail par closeuse, par livreur, par produit (avec pub et bénéfice), par ville, et le stock restant avec alerte. Période : aujourd'hui / 7 j / 30 j / tout.
- Si Meta était mal réglé au moment d'une livraison : corrige la Config puis exécute `renvoyerLivraisonsMeta` dans Apps Script.

## 5. L'appli installable (Chrome, téléphone, ordinateur)
Les fichiers sont dans `crm-app/` (index.html, app.js, config.js, manifest, sw.js, icônes).
1. Mets l'adresse de l'application Web (étape 3) dans `config.js` : `window.CRM_API = 'https://script.google.com/macros/s/.../exec';`
2. Mets le dossier en ligne (GitHub Pages, gratuit). Tu obtiens une adresse du type `https://ton-compte.github.io/crm/`.
3. Ouvre cette adresse dans Chrome : bouton **Installer** en haut (ou menu ⋮ > Installer l'application / Ajouter à l'écran d'accueil). L'appli s'ouvre ensuite comme une vraie appli, avec son icône.
4. La closeuse et le livreur font pareil sur leur téléphone, puis entrent leur code.
L'appli se rafraîchit toute seule toutes les 2 minutes quand elle est ouverte.

## 6. Commandes en direct avec n8n (facultatif)
Sans n8n, le CRM lit déjà l'onglet EasySell toutes les 5 minutes : ça marche tout seul.
Si tu veux du quasi-instantané avec n8n :
1. Dans Config, mets un long mot de passe dans `CLE_WEBHOOK`.
2. Dans n8n : Importer le fichier `crm-app/n8n-easysell-vers-crm.json`, connecte ton compte Google, remplace l'adresse du serveur et la clé.
3. Vérifie les noms de colonnes dans le nœud « Envoyer au CRM » (Full name, Phone, City…) : mets ceux de ton onglet EasySell.
À savoir : n8n Cloud est payant ; la version gratuite doit tourner sur un PC ou un serveur allumé 24 h/24.
