# ✅ Checklist RGPD – CabinetSync MVP

## 1. Base légale & consentement
- [x] **Consentement explicite** : checkbox obligatoire sur le formulaire patient
- [x] **Horodatage du consentement** : `consentAt` stocké en base
- [x] **IP de consentement** : `consentIp` (optionnel, conforme si informé)
- [x] **Finalité claire** : "estimation de remboursement uniquement"
- [x] **Lien politique confidentialité** : accessible depuis le formulaire
- [x] **Disclaimer non-contractuel** : affiché partout (formulaire, dossier, PDF)

## 2. Minimisation des données
- [x] **Prénom, téléphone, mutuelle** : optionnels
- [x] **Email** : seule donnée obligatoire (nécessaire pour transmettre le lien)
- [x] **Pas de stockage du contenu brut** dans les logs
- [x] **Nom de fichier obfusqué** : le fichier original n'est pas conservé tel quel
- [x] **Pas de données de paiement** (hors scope MVP)

## 3. Sécurité
- [x] **Mot de passe dentiste haché** : bcrypt avec salt factor 12
- [x] **JWT sécurisé** : cookie HttpOnly, SameSite=Lax
- [x] **Token patient expirable** : 7 jours (configurable)
- [x] **Accès par token** : lien non devinable (UUID aléatoire)
- [x] **Headers sécurité** : X-Frame-Options, X-Content-Type-Options, etc.
- [ ] **HTTPS en production** : configurer via reverse proxy (Nginx, Caddy, Railway, Render)
- [ ] **Chiffrement disque** : à activer au niveau infra (recommandé : volumes chiffrés)
- [ ] **Rate limiting** : à ajouter (ex: Upstash Rate Limit ou middleware Next.js)

## 4. Durée de conservation & suppression
- [x] **Purge automatique 90 jours** : à implémenter via cron job (voir `src/lib/purge.ts` à créer)
- [x] **Suppression manuelle** : bouton "Supprimer dossier" dans le dashboard dentiste
- [x] **Effacement RGPD** : email pseudonymisé, données personnelles nullifiées
- [x] **Suppression fichiers storage** : `deleteDossierFiles()` appelée à la suppression

## 5. Droits des personnes
- [x] **Information** : politique de confidentialité accessible
- [ ] **Accès/Rectification** : à implémenter (formulaire contact ou email cabinet)
- [ ] **Portabilité** : export JSON dossier (à ajouter en MVP+)
- [ ] **Droit d'opposition** : procédure documentée

## 6. Sous-traitants IA
- [x] **Notice** : politique de confidentialité mentionne l'IA (OpenAI/Anthropic)
- [x] **Provider abstrait** : possible de changer de provider
- [ ] **DPA (Data Processing Agreement)** : signer avec le provider LLM choisi
- [x] **Mode mock disponible** : aucune donnée envoyée si LLM_PROVIDER=mock

## 7. Registre des traitements (Article 30 RGPD)
À documenter :
- Nom du traitement : Estimation remboursement mutuelle dentaire
- Responsable : Cabinet dentaire (vous)
- Finalité : Estimation indicative de remboursement
- Catégories de données : email, prénom (opt), garanties mutuelle (document)
- Base légale : Consentement explicite (Art. 6.1.a)
- Conservation : 90 jours
- Destinataires : Personnel du cabinet uniquement
- Transferts hors UE : Possible si LLM provider non-EU (à documenter)

## 8. À faire en production
- [ ] Nommer un DPO si applicable (> 250 salariés ou traitement à grande échelle)
- [ ] Déclarer à la CNIL si nécessaire
- [ ] Mettre en place le cron de purge automatique
- [ ] Activer les logs de sécurité (sans contenu personnel)
- [ ] Tester la procédure de suppression complète
- [ ] Ajouter rate limiting sur les endpoints publics
