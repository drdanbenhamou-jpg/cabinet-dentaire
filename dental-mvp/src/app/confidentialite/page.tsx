// src/app/confidentialite/page.tsx
export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-3xl mx-auto py-12 px-6">
        <h1 className="text-3xl font-bold text-slate-800 mb-2">Politique de confidentialité</h1>
        <p className="text-slate-500 text-sm mb-8">Version MVP – Cabinet Dentaire</p>

        <div className="card space-y-6 text-sm text-slate-700 leading-relaxed">
          <section>
            <h2 className="text-lg font-semibold mb-2">1. Responsable du traitement</h2>
            <p>Le cabinet dentaire utilisant cette application est responsable du traitement de vos données personnelles.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mb-2">2. Données collectées</h2>
            <p>Nous collectons uniquement les données nécessaires à l'estimation de remboursement :</p>
            <ul className="list-disc list-inside mt-2 space-y-1 text-slate-600">
              <li>Adresse email (obligatoire, pour vous transmettre votre dossier)</li>
              <li>Prénom (optionnel)</li>
              <li>Numéro de téléphone (optionnel)</li>
              <li>Nom de votre mutuelle et formule (optionnel)</li>
              <li>Votre tableau de garanties (document PDF ou image)</li>
              <li>Consentement (date, heure)</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold mb-2">3. Finalité du traitement</h2>
            <p>Vos données sont utilisées <strong>uniquement</strong> pour :</p>
            <ul className="list-disc list-inside mt-2 space-y-1 text-slate-600">
              <li>Analyser votre tableau de garanties mutuelle via intelligence artificielle</li>
              <li>Calculer une estimation de remboursement pour votre devis dentaire</li>
              <li>Vous transmettre cette estimation par email et via une page sécurisée</li>
            </ul>
            <p className="mt-2 text-red-700 font-medium">⚠️ Ces estimations sont non contractuelles. Aucune demande de prise en charge officielle n'est effectuée automatiquement.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mb-2">4. Sécurité des données</h2>
            <ul className="list-disc list-inside space-y-1 text-slate-600">
              <li>Documents stockés avec des noms obfusqués (non devinables)</li>
              <li>Accès au dossier via token sécurisé à usage temporaire (7 jours)</li>
              <li>Communications chiffrées (HTTPS en production)</li>
              <li>Accès dentiste protégé par authentification avec mot de passe haché</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold mb-2">5. Durée de conservation</h2>
            <p>Vos données sont <strong>automatiquement supprimées après 90 jours</strong> à compter de leur dépôt. Vous pouvez demander la suppression immédiate en contactant le cabinet.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mb-2">6. Vos droits (RGPD)</h2>
            <p>Conformément au RGPD, vous disposez des droits suivants :</p>
            <ul className="list-disc list-inside mt-2 space-y-1 text-slate-600">
              <li><strong>Accès</strong> : obtenir une copie de vos données</li>
              <li><strong>Rectification</strong> : corriger des données inexactes</li>
              <li><strong>Effacement</strong> : demander la suppression de vos données</li>
              <li><strong>Opposition</strong> : vous opposer au traitement</li>
              <li><strong>Portabilité</strong> : recevoir vos données dans un format structuré</li>
            </ul>
            <p className="mt-2">Pour exercer ces droits, contactez directement le cabinet dentaire.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mb-2">7. Partage des données</h2>
            <p>Vos données <strong>ne sont pas vendues ni partagées</strong> avec des tiers. Elles ne sont pas utilisées à des fins publicitaires. Seul le personnel du cabinet a accès à votre dossier.</p>
            <p className="mt-2">L'analyse IA peut utiliser un service tiers (OpenAI / Anthropic) – dans ce cas, le document est traité pour extraction uniquement et non conservé par ces services selon leurs politiques.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mb-2">8. Contact & réclamation</h2>
            <p>Pour toute question ou réclamation, contactez votre cabinet dentaire. Vous pouvez également contacter la <strong>CNIL</strong> : <a href="https://www.cnil.fr" className="text-blue-600 underline">cnil.fr</a></p>
          </section>
        </div>
      </div>
    </div>
  );
}
