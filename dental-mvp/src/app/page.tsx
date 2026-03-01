'use client';
// src/app/page.tsx - Patient upload page
import { useState, useRef } from 'react';
import Link from 'next/link';

type Step = 'form' | 'uploading' | 'success';

const HELP_TEXT = `Bonjour,

Je suis patient(e) du Cabinet Dentaire [NOM DU CABINET] et j'aurais besoin de mon tableau de garanties pour la section dentaire (prothèses, implants, soins, orthodontie, parodontologie).

Pourriez-vous me l'envoyer par email ou m'indiquer comment le télécharger depuis mon espace adhérent ?

Merci d'avance.`;

export default function PatientUploadPage() {
  const [step, setStep] = useState<Step>('form');
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    email: '',
    firstName: '',
    phone: '',
    insurerName: '',
    contractName: '',
    consent: false,
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (!file) { setError('Veuillez sélectionner votre document.'); return; }
    if (!form.consent) { setError('Le consentement est obligatoire.'); return; }
    if (!form.email) { setError('L\'email est obligatoire.'); return; }

    setStep('uploading');

    const fd = new FormData();
    fd.append('document', file);
    fd.append('email', form.email);
    fd.append('firstName', form.firstName);
    fd.append('phone', form.phone);
    fd.append('insurerName', form.insurerName);
    fd.append('contractName', form.contractName);
    fd.append('consentGiven', 'true');

    try {
      const res = await fetch('/api/patients/upload', { method: 'POST', body: fd });
      const data = await res.json();

      if (!data.success) {
        setError(data.error || 'Erreur lors de l\'envoi.');
        setStep('form');
        return;
      }

      setToken(data.data.token);
      setStep('success');
    } catch {
      setError('Erreur réseau. Veuillez réessayer.');
      setStep('form');
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) setFile(f);
  }

  function copyHelp() {
    navigator.clipboard.writeText(HELP_TEXT);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (step === 'success') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center p-4">
        <div className="card max-w-md w-full text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-4xl">✅</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-800 mb-2">Document reçu !</h1>
          <p className="text-slate-600 mb-6">
            Votre tableau de garanties a bien été déposé. Notre cabinet va analyser votre document et vous préparer une estimation de remboursement.
          </p>
          <div className="bg-blue-50 rounded-lg p-4 mb-6 text-sm text-blue-800">
            📧 Un email de confirmation vous a été envoyé avec le lien de votre dossier.
          </div>
          <p className="text-xs text-slate-400">
            Vos données sont sécurisées et supprimées automatiquement après 90 jours (RGPD).
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100">
      {/* Header */}
      <header className="bg-blue-900 text-white py-4 px-6 shadow-lg">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold" style={{ fontFamily: 'DM Sans' }}>🦷 Cabinet Dentaire</h1>
            <p className="text-blue-200 text-sm">Estimation de remboursement mutuelle</p>
          </div>
          <Link href="/dentiste" className="text-xs text-blue-300 hover:text-white transition">
            Accès dentiste →
          </Link>
        </div>
      </header>

      <main className="max-w-2xl mx-auto py-8 px-4">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-slate-800 mb-2">
            Déposez votre tableau de garanties
          </h2>
          <p className="text-slate-600">
            En moins de 2 minutes, estimez ce que votre mutuelle remboursera pour vos soins dentaires.
          </p>
        </div>

        {/* Help accordion */}
        <div className="card mb-6">
          <button
            onClick={() => setShowHelp(!showHelp)}
            className="w-full flex items-center justify-between text-left"
          >
            <span className="font-medium text-blue-800">📄 Où trouver mon tableau de garanties ?</span>
            <span className="text-slate-400">{showHelp ? '▲' : '▼'}</span>
          </button>
          {showHelp && (
            <div className="mt-4 text-sm text-slate-600 space-y-3">
              <p><strong>3 façons de le trouver :</strong></p>
              <ol className="list-decimal list-inside space-y-2 ml-2">
                <li><strong>Application mobile</strong> de votre mutuelle → "Mes garanties" ou "Mon contrat"</li>
                <li><strong>Espace adhérent web</strong> → section "Remboursements" ou "Garanties dentaires"</li>
                <li><strong>Email à votre mutuelle</strong> → utilisez le modèle ci-dessous :</li>
              </ol>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 font-mono text-xs whitespace-pre-wrap">
                {HELP_TEXT}
              </div>
              <button onClick={copyHelp} className="btn-secondary text-sm py-2 px-4">
                {copied ? '✅ Copié !' : '📋 Copier ce modèle'}
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="card space-y-5">
          <h3 className="section-title">📝 Vos informations</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Prénom (optionnel)</label>
              <input
                className="input"
                placeholder="Marie"
                value={form.firstName}
                onChange={e => setForm({ ...form, firstName: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Email <span className="text-red-500">*</span></label>
              <input
                className="input"
                type="email"
                placeholder="marie@email.fr"
                required
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Téléphone (optionnel)</label>
              <input
                className="input"
                type="tel"
                placeholder="06 12 34 56 78"
                value={form.phone}
                onChange={e => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Mutuelle (optionnel)</label>
              <input
                className="input"
                placeholder="Harmonie Mutuelle, MGEN…"
                value={form.insurerName}
                onChange={e => setForm({ ...form, insurerName: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="label">Formule / Contrat (optionnel)</label>
            <input
              className="input"
              placeholder="Formule Confort, Option 3…"
              value={form.contractName}
              onChange={e => setForm({ ...form, contractName: e.target.value })}
            />
          </div>

          {/* File drop zone */}
          <div>
            <label className="label">Document <span className="text-red-500">*</span></label>
            <div
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                dragOver ? 'border-blue-500 bg-blue-50' : file ? 'border-green-400 bg-green-50' : 'border-slate-300 hover:border-blue-400 hover:bg-slate-50'
              }`}
            >
              {file ? (
                <div>
                  <span className="text-3xl">📄</span>
                  <p className="font-medium text-green-700 mt-2">{file.name}</p>
                  <p className="text-sm text-slate-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                  <button
                    type="button"
                    onClick={e => { e.stopPropagation(); setFile(null); }}
                    className="text-xs text-red-500 mt-1 hover:underline"
                  >
                    Supprimer
                  </button>
                </div>
              ) : (
                <div>
                  <span className="text-4xl">📤</span>
                  <p className="font-medium text-slate-700 mt-2">Glissez votre document ici</p>
                  <p className="text-sm text-slate-500 mt-1">ou cliquez pour parcourir</p>
                  <p className="text-xs text-slate-400 mt-2">PDF, JPG, PNG, HEIC • Max 20 MB</p>
                </div>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.heic,.heif,.webp"
              className="hidden"
              onChange={e => e.target.files?.[0] && setFile(e.target.files[0])}
            />
          </div>

          {/* Consent */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5 rounded"
                checked={form.consent}
                onChange={e => setForm({ ...form, consent: e.target.checked })}
              />
              <span className="text-sm text-slate-600">
                J'accepte que le Cabinet Dentaire traite mon document pour estimer mon remboursement.
                Mes données sont chiffrées, utilisées uniquement pour cette estimation, et supprimées
                automatiquement après 90 jours. <a href="/confidentialite" className="text-blue-600 underline" target="_blank">Politique de confidentialité</a>
              </span>
            </label>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
              ⚠️ {error}
            </div>
          )}

          <button
            type="submit"
            disabled={step === 'uploading'}
            className="btn-primary w-full text-base py-3"
          >
            {step === 'uploading' ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                </svg>
                Envoi en cours…
              </span>
            ) : '📤 Envoyer mon document'}
          </button>

          <p className="text-center text-xs text-slate-400">
            🔒 Document chiffré • Données non partagées • Estimation non contractuelle
          </p>
        </form>
      </main>
    </div>
  );
}
