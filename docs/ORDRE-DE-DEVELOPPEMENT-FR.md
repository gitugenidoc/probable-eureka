# GeniDoc Hayat - Ordre de Developpement Front, Backend, API, Protocoles et Securite

## 1. Objectif

Ce document met le projet dans le bon ordre de developpement, a partir du code reel present dans:

- `frontend/`
- `backend/src/`
- `scripts/database-schema.sql`
- `docs/FHIR-ARCHITECTURE.md`

L'objectif est de separer:

- ce qui existe deja
- ce qui est partiellement implemente
- ce qui est documente mais non branche
- ce qui manque pour une plateforme medicale exploitable

---

## 2. Etat reel du projet

## 2.1 Frontend

Le frontend est mixte:

- un front Next.js moderne dans `frontend/pages/`
- plusieurs pages HTML statiques encore actives
- des librairies client (`api-client.js`, `auth-service.js`, `auth-store.js`) qui ne suivent pas toutes le meme contrat

Fonctionnel ou present:

- page publique `frontend/pages/index.js`
- login React `frontend/pages/auth/login.js`
- dashboards React patient, medecin, admin, pharmacien
- pages React patients, consultations, rendez-vous, carte digitale
- page HTML DMP `frontend/pages/dmp-dashboard.html`

Problemes constates cote front:

- le front React et les pages HTML utilisent des conventions API differentes
- le stockage du token n'est pas uniforme
- certaines pages pointent vers des endpoints inexistants ou non montes
- plusieurs actions UI affichent encore des `TODO`

## 2.2 Backend

Le backend est un serveur Express unique dans `backend/src/index.js` avec:

- authentification JWT/LDAP
- gestion patients
- rendez-vous
- consultations
- prescriptions
- facturation
- cartes digitales
- routes FHIR
- Redis et Kafka initialises au demarrage

Problemes constates cote backend:

- certaines routes existent mais ne sont pas branchees dans `index.js`
- certains fichiers utilisent des middlewares incompatibles entre eux
- plusieurs routes pointent vers des services ou chemins errones
- la documentation annonce plus d'APIs que celles reelement exposees

## 2.3 Base de donnees

La base declare les blocs metier principaux:

- `users`
- `user_roles`
- `fhir_resources`
- `dmp`
- `dmp_access_permissions`
- `dmp_access_logs`
- `organizations`
- `sih_integrations`
- `genidoc_cards`
- `card_scans`
- `appointments`
- `consultations`
- `prescriptions`
- `invoices`
- `api_access_logs`

Probleme majeur:

- `scripts/database-schema.sql` contient des syntaxes `INDEX (...)` a l'interieur des `CREATE TABLE`, ce qui n'est pas valide en PostgreSQL
- les insertions RBAC de fin de fichier referencent `user_type` dans `user_roles`, alors que cette colonne n'existe pas dans cette table

---

## 3. Ordre correct de developpement

## 3.1 Etape 1 - Stabiliser les fondations techniques

Avant de construire de nouvelles fonctions medicales, il faut rendre coherents:

1. le contrat d'authentification
2. les prefixes API
3. les middlewares RBAC
4. les schemas de base de donnees
5. le mapping front <-> backend

Livrables:

- un seul format de token
- un seul stockage front (`accessToken`, `refreshToken`, `user`)
- un seul prefixe API (`/api/...`)
- un seul middleware de permission reutilise partout
- un schema SQL executable sans correction manuelle

Sans cette etape, tout le reste devient fragile.

## 3.2 Etape 2 - Finaliser le noyau medical

Le coeur produit doit etre termine dans cet ordre:

1. patient
2. DMP
3. rendez-vous
4. consultation
5. prescription
6. examens/documents
7. vaccination
8. facturation

Pourquoi cet ordre:

- le patient est la racine de toutes les autres ressources
- le DMP centralise la vision clinique
- le rendez-vous cree le contexte de prise en charge
- la consultation produit les actes medicaux
- la prescription, les examens et les documents derivent de la consultation
- la facturation doit etre rattachee a des actes valides

## 3.3 Etape 3 - Ajouter l'interoperabilite

Une fois le noyau stable:

1. exposer les ressources FHIR necessaires
2. gerer les bundles d'export
3. brancher les SIH externes
4. tracer tous les acces inter-systemes

## 3.4 Etape 4 - Renforcer la securite et la conformite

Cette etape ne doit pas etre faite "a la fin seulement". Elle doit accompagner toutes les precedentes, mais sa verification complete vient apres le noyau metier stabilise.

---

## 4. Frontend a construire et finaliser

## 4.1 Front office public

Portee:

- landing page
- presentation de la plateforme
- contact
- mentions legales
- politique de confidentialite

Exigences:

- SEO propre
- parcours clair vers connexion
- aucune exposition de donnees medicales

## 4.2 Authentification

Ecrans:

- login
- rafraichissement de session
- logout
- gestion multi-hopital
- gestion erreurs d'authentification

Problemes reels a corriger:

- `frontend/pages/auth/login.js` stocke `accessToken`
- `frontend/lib/api-client.js` lit `token`
- `frontend/lib/auth-service.js` parse `token`

Impact:

- les appels API peuvent partir sans bearer valide
- l'etat de session peut sembler connecte cote UI mais invalide cote backend

## 4.3 Espace medecin

Le front medecin doit couvrir:

- liste des patients
- fiche patient
- consultation en cours
- historique des consultations
- prescription
- examens
- acces DMP
- agenda

Etat actuel:

- les pages React existent
- l'assemblage fonctionnel n'est pas encore complet
- plusieurs donnees attendues par le front ne correspondent pas au backend

## 4.4 Espace patient

Le front patient doit couvrir:

- profil
- rendez-vous
- consultations terminees
- ordonnances
- documents
- historique d'acces au DMP
- consentements

Manque principal:

- peu d'ecrans sont relies a un vrai flux patient bout-en-bout

## 4.5 Espace pharmacien

Doit couvrir:

- lecture des prescriptions
- validation
- dispensation
- renouvellement si autorise
- trace de delivrance

Etat:

- dashboard present
- flux metier incomplet

## 4.6 DMP

Le DMP doit etre la vue clinique pivot.

Sections attendues:

- identite
- contacts
- allergies
- antecedents et conditions
- constantes
- traitements actifs
- consultations
- examens
- vaccinations
- documents
- droits d'acces
- audit

Problemes reels:

- `frontend/pages/dmp-dashboard.html` appelle `/api/dmp/...`
- la route DMP existe dans `backend/src/routes/dmp-api.js`
- mais elle n'est pas montee dans `backend/src/index.js`
- l'onglet `Access & Audit` est encore en `TODO`
- le telechargement PDF et le partage sont encore en `TODO`

---

## 5. Backend a construire et finaliser

## 5.1 Authentification et session

Objectif:

- authentifier les utilisateurs par hopital
- produire un access token court
- produire un refresh token
- stocker et invalider les sessions dans Redis

Existant:

- login LDAP
- refresh
- logout
- logout-all
- sessions
- me

Points a finaliser:

- aligner le payload JWT avec les attentes du frontend
- harmoniser `id`, `userId`, `hospital`, `hospitalId`, `roles`, `permissions`
- ajouter rotation de refresh token
- ajouter verrouillage apres echecs repetes

## 5.2 Gestion patients

Objectif:

- CRUD patient
- recherche
- allergies
- conditions
- constantes
- acces DPI/DMP

Existant:

- `backend/src/routes/patients.js` couvre une bonne base

Point bloqueur:

- cette route depend de `permission-checker.js`, alors que d'autres routes utilisent un autre modele de permission

## 5.3 DMP

Objectif:

- lecture DMP
- creation DMP
- ajout allergies
- ajout medicaments
- ajout consultations
- ajout examens
- ajout immunisations
- ajout documents
- export FHIR
- gestion des acces
- audit

Existant:

- `backend/src/routes/dmp-api.js`
- `backend/src/lib/dmp-service.js`

Probleme critique:

- le routeur DMP n'est pas branche dans `backend/src/index.js`

Conclusion:

- le DMP est documente et code en partie, mais actuellement indisponible via l'API principale

## 5.4 Rendez-vous

Objectif:

- prise de rendez-vous
- verif disponibilite
- conflits
- confirmation
- annulation
- agenda medecin
- indisponibilites

Existant:

- `backend/src/routes/appointments.js`

Points positifs:

- validation Joi
- detection de conflits
- calendrier et disponibilites

Points a corriger:

- verifier la coherence entre `req.user.hospital`, `req.user.hospitalId`, `req.user.id`, `req.user.userId`
- harmoniser le contrat de reponse avec le frontend

## 5.5 Consultations

Objectif:

- ouvrir une consultation
- saisir motif, plainte principale, constantes, observations
- mettre a jour la consultation
- la cloturer
- y rattacher des prescriptions

Existant:

- `backend/src/routes/consultations.js`

Problemes critiques:

- ce fichier redefinit un `checkPermission` local different du systeme global
- il attend `req.user.role`, `req.user.tenantId`, `req.user.userId`
- le middleware principal injecte plutot `roleCode`, `hospitalId`, `id`

Conclusion:

- la route consultation n'est pas alignee avec le middleware d'authentification reel

## 5.6 Prescriptions

Objectif:

- creer une ordonnance
- lister les prescriptions
- dispenser
- renouveler
- expirer

Etat reel:

- `backend/src/routes/prescriptions.js` est encore un squelette

Conclusion:

- les APIs prescription classiques manquent encore
- seul le volet FHIR `MedicationRequest` est partiellement avance

## 5.7 Facturation

Objectif:

- creer facture
- encaisser paiement
- rembourser
- gerer assurance
- exporter facture

Existant:

- `backend/src/routes/billing.js`

Problemes critiques:

- import de service invalide: `../../services/billing-service`
- le service reel est dans `backend/src/lib/billing-service.js`
- middleware utilise `auth` comme fonction alors que le module exporte un objet

Conclusion:

- la facturation est largement decrite mais non fiable dans son etat actuel

## 5.8 Cartes digitales

Objectif:

- creer carte patient
- consultation carte active
- historique
- scan QR
- scan NFC
- revocation
- remplacement

Existant:

- `backend/src/routes/digital-cards.js`
- `backend/src/lib/digital-card-service.js`

Problemes a corriger:

- le frontend `api-client.js` appelle `/card/...`
- le backend expose `/api/digital-cards/...`
- les prefixes ne sont pas alignes

## 5.9 FHIR

Objectif:

- exposer les ressources de reference
- supporter read, create, update, delete, search
- exporter l'historique
- publier un `CapabilityStatement`

Existant:

- `backend/src/routes/fhir.js`

Limites actuelles:

- couverture inegale selon les ressources
- mismatch de middleware: import de `checkPermission` depuis `middleware/auth`
- l'authentification reelle SMART on FHIR n'est pas en place

---

## 6. APIs manquantes ou incoherentes

## 6.1 APIs documentees mais non montees

- `/api/dmp/...` existe en fichier mais n'est pas branchee dans `backend/src/index.js`
- `/api/organization/...` existe en fichier mais n'est pas branchee
- `/api/card/...` est referencee cote frontend mais n'existe pas sous cette forme

## 6.2 APIs montees mais encore incompletes

- `/api/prescriptions`
- `/api/billing`
- `/api/consultations`

## 6.3 APIs a ajouter pour un parcours medical complet

Bloc patient:

- `GET /api/patients/:id/documents`
- `POST /api/patients/:id/documents`
- `GET /api/patients/:id/immunizations`
- `POST /api/patients/:id/immunizations`
- `GET /api/patients/:id/examinations`
- `POST /api/patients/:id/examinations`

Bloc DMP:

- `GET /api/dmp/:patientId/permissions`
- `POST /api/dmp/:patientId/export-pdf`
- `POST /api/dmp/:patientId/share-link`
- `POST /api/dmp/:patientId/revoke-share`

Bloc consultation:

- `POST /api/consultations/:id/documents`
- `POST /api/consultations/:id/exams`
- `POST /api/consultations/:id/diagnoses`
- `POST /api/consultations/:id/close`

Bloc prescription:

- `GET /api/prescriptions/:id`
- `POST /api/prescriptions/:id/dispense`
- `POST /api/prescriptions/:id/refill`
- `POST /api/prescriptions/:id/cancel`

Bloc facturation:

- `GET /api/billing/patients/:patientId/balance`
- `GET /api/billing/invoices/:invoiceId/payments`
- `POST /api/billing/invoices/:invoiceId/send`

Bloc interop:

- `POST /api/fhir/Bundle`
- `GET /api/fhir/Patient/:id/$everything`
- `POST /api/fhir/Subscription`

---

## 7. Protocoles medicaux a formaliser dans le systeme

Les protocoles ci-dessous ne sont pas des conseils medicaux. Ce sont des protocoles applicatifs et de tracabilite a integrer dans le logiciel.

## 7.1 Protocole d'identitovigilance

Avant toute consultation:

1. verifier l'identite patient
2. verifier un identifiant secondaire
3. verifier le bon dossier
4. tracer qui a ouvert le dossier

A implementer:

- double verification identitaire
- horodatage d'ouverture du dossier
- historisation des changements d'identite

## 7.2 Protocole de consentement

Le systeme doit gerer:

- consentement d'acces au DMP
- consentement de partage inter-etablissements
- retrait de consentement
- preuve de consentement

Donnees a stocker:

- patient
- professionnel concerne
- type de consentement
- date de debut
- date d'expiration
- trace du retrait

## 7.3 Protocole de rendez-vous

Cycle:

1. demande
2. verification disponibilite
3. confirmation
4. rappel
5. arrivee
6. consultation
7. cloture ou no-show

Regles metier:

- pas de double booking
- motif obligatoire
- specialite associee
- politique d'annulation tracee

## 7.4 Protocole de consultation

La consultation doit suivre une structure minimale:

1. motif
2. plainte principale
3. constantes
4. antecedents utiles
5. examen clinique
6. hypothese/diagnostic
7. plan therapeutique
8. documents et examens
9. cloture

Donnees minimales:

- praticien
- patient
- date
- specialite
- status
- observations cliniques
- diagnostic code
- plan

## 7.5 Protocole de prescription

Chaque ordonnance doit contenir:

- medicament
- dosage
- unite
- frequence
- voie
- duree
- quantite
- instructions
- prescripteur
- date
- statut

Controles de securite a ajouter:

- verification allergies
- verification duplications therapeutiques
- verification interaction medicamenteuse
- verification validite du prescripteur

## 7.6 Protocole d'examens et resultats

Le systeme doit distinguer:

- demande d'examen
- realisation
- resultat brut
- interpretation
- validation biologique/radiologique si applicable

Chaque resultat doit etre rattache a:

- patient
- consultation
- praticien demandeur
- date de prelevement ou examen
- date de validation

## 7.7 Protocole vaccinal

Chaque vaccination doit enregistrer:

- vaccin
- lot
- date
- dose
- voie
- injecteur
- prochaine date
- evenement indesirable eventuel

## 7.8 Protocole d'audit clinique

Chaque acces sensible doit enregistrer:

- qui
- quoi
- quand
- pourquoi si possible
- succes/echec
- source IP/appareil

Cas critiques:

- ouverture DMP
- export
- partage
- revocation
- consultation
- prescription
- facturation

---

## 8. Securite a mettre dans le bon ordre

## 8.1 Securite immediate

A corriger en premier:

1. alignement du middleware auth
2. RBAC unique
3. protection de toutes les routes sensibles
4. suppression des routes ouvertes par erreur
5. secrets forts pour JWT et chiffrement

## 8.2 Securite applicative

A imposer ensuite:

- hash mots de passe si comptes locaux
- rotation refresh tokens
- expiration session
- rate limiting par IP et par utilisateur
- validation Joi stricte sur toutes les routes
- sanitation des champs texte
- journaux d'erreur sans fuite de PHI

## 8.3 Securite medicale et conformite

Elements obligatoires:

- chiffrement au repos pour donnees sensibles
- TLS en transit
- audit immuable ou durci
- moindre privilege par role
- segregation patient/medecin/pharmacien/admin
- export des donnees a la demande
- suppression logique et retention reglee

## 8.4 Securite d'interoperabilite

Pour les APIs FHIR et SIH:

- API keys dediees par partenaire
- OAuth2/SMART on FHIR si objectif reel d'interoperabilite
- whitelisting des IP ou mTLS pour partenaires sensibles
- signature et controle des flux entrants
- journaux separes pour integration

---

## 9. Roadmap d'implementation recommandee

## Sprint 1 - Stabilisation

- corriger schema SQL
- unifier middleware auth et permissions
- brancher les routes manquantes
- unifier les prefixes API
- unifier le stockage des tokens front

## Sprint 2 - Noyau patient et DMP

- finaliser CRUD patient
- monter DMP
- finaliser allergies, conditions, constantes
- afficher audit et permissions dans le front DMP

## Sprint 3 - Parcours de soin

- finaliser rendez-vous
- finaliser consultation
- finaliser prescriptions
- lier consultation -> prescription -> DMP

## Sprint 4 - Documents, examens, vaccination

- upload documents
- gestion examens
- immunisations
- export PDF DMP

## Sprint 5 - Facturation et pharmacie

- corriger service billing
- dispensation pharmacien
- remboursements
- exports facture

## Sprint 6 - FHIR et integrations

- corriger middleware FHIR
- enrichir `CapabilityStatement`
- export bundles
- endpoints d'integration SIH

## Sprint 7 - Hardening securite

- MFA admin et medecins
- rotation secrets
- supervision audit
- tests de charge
- tests de securite

---

## 10. Priorites critiques detectees dans le code

Priorite P0:

- monter `dmp-api.js` dans `backend/src/index.js`
- corriger les incompatibilites `req.user`
- unifier `checkPermission`
- corriger le contrat token front
- corriger `scripts/database-schema.sql`

Priorite P1:

- finaliser `prescriptions.js`
- corriger `billing.js`
- aligner `/api/digital-cards` et le frontend
- activer audit DMP dans le front

Priorite P2:

- PDF, partage, export
- FHIR avance
- SIH integration
- analytics et supervision

---

## 11. Conclusion

Le projet a deja une base riche, mais il est encore a un stade "avance mais non aligne". Le probleme principal n'est pas le manque total de code. Le vrai probleme est l'incoherence entre:

- la documentation
- les routes montees
- les middlewares
- les contrats frontend/backend
- le schema de base

Le bon ordre est donc:

1. stabiliser auth, RBAC, schema et montage des routes
2. finaliser patient + DMP
3. finaliser rendez-vous + consultation + prescription
4. finaliser examens + documents + vaccination
5. finaliser facturation + pharmacie
6. durcir FHIR et securite

Si cet ordre est respecte, la plateforme devient exploitable. Si on saute directement vers de nouvelles pages ou de nouvelles integrations, les regressions vont continuer.
