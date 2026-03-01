'use client';
// src/app/dentiste/dossiers/[id]/page.tsx
import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { v4 as uuidv4 } from 'uuid';
import type { TreatmentLine, TreatmentCategory, EstimateBreakdown } from '@/types';

type Tab = 'extraction' | 'devis' | 'resultat';

interface Dossier {
  id: string;
  token: string;
  email: string;
  firstName?: string;
  insurerName?: string;
  contractName?: string;
  status: string;
  documents: { id: string; storagePath: string; mimeType: string }[];
  extractions: {
    id: string;
    rawJson: Record<string, unknown>;
    summaryText: string;
    uncertainties: string[];
    ocrQuality: number;
    extractionQuality: number;
    overallConfidence: number;
    manualOverrides?: Record<string, unknown>;
    isValidated: boolean;
  }[];
  treatmentPlans: {
    id: string;
    name: string;
    lines: TreatmentLine[];
    totalEur: number;
    estimates: { reimbursementMin: number; reimbursementMax: number; racMin: number; racMax: number; confidenceScore: number; breakdown: EstimateBreakdown; recommendations: string[] }[];
  }[];
}

const fmt = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' €';

const CATEGORIES: { value: TreatmentCategory; label: string }[] = [
  { value: 'soins', label: 'Soins conservateurs' },
  { value: 'prothese', label: 'Prothèse' },
  { value: 'implant', label: 'Implant' },
  { value: 'paro', label: 'Parodontologie' },
  { value: 'ortho', label: 'Orthodontie' },
  { value: 'autre', label: 'Autre' },
];

function emptyLine(): TreatmentLine {
  return { id: uuidv4(), label: '', category: 'soins', quantity: 1, unitPrice: 0, totalPrice: 0 };
}

export default function DossierDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [dossier, setDossier] = useState<Dossier | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('extraction');
  const [lines, setLines] = useState<TreatmentLine[]>([emptyLine()]);
  const [planName, setPlanName] = useState('Plan de traitement');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  const fetchDossier = useCallback(() => {
    fetch(`/api/dentist/dossiers/${id}`)
      .then(r => {
        if (r.status === 401) { router.push('/dentiste'); return null; }
        return r.json();
      })
      .then(data => {
        if (data?.success) {
          setDossier(data.data);
          if (data.data.treatmentPlans?.[0]) {
            const plan = data.data.treatmentPlans[0];
            setLines(plan.lines);
            setPlanName(plan.name);
          }
        }
      })
      .finally(() => setLoading(false));
  }, [id, router]);

  useEffect(() => { fetchDossier(); }, [fetchDossier]);

  function updateLine(idx: number, field: keyof TreatmentLine, value: string | number) {
    setLines(prev => prev.map((l, i) => {
      if (i !== idx) return l;
      const updated = { ...l, [field]: value };
      if (field === 'quantity' || field === 'unitPrice') {
        updated.totalPrice = Math.round((Number(updated.quantity) * Number(updated.unitPrice)) * 100) / 100;
      }
      return updated;
    }));
  }

  async function savePlan() {
    setSaving(true);
    try {
      const res = await fetch(`/api/dentist/dossiers/${id}/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: planName, lines }),
      });
      const data = await res.json();
      if (data.success) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
        fetchDossier();
        setTab('resultat');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    const res = await fetch(`/api/dentist/dossiers/${id}`, { method: 'DELETE' });
    if ((await res.json()).success) router.push('/dentiste/dossiers');
  }

  async function validateExtraction() {
    await fetch(`/api/dentist/dossiers/${id}/extraction`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isValidated: true }),
    });
    fetchDossier();
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="w-10 h-10 border-4 border-blue-800 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (!dossier) return <div className="p-8 text-center">Dossier introuvable</div>;

  const extraction = dossier.extractions[0];
  const latestPlan = dossier.treatmentPlans[0];
  const estimate = latestPlan?.estimates?.[0];
  const totalDevis = lines.reduce((s, l) => s + l.totalPrice, 0);

  const racColor = (pct: number) => pct <= 20 ? 'text-green-700 bg-green-50' : pct <= 50 ? 'text-orange-700 bg-orange-50' : 'text-red-700 bg-red-50';

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top bar */}
      <div className="bg-blue-900 text-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dentiste/dossiers" className="text-blue-300 hover:text-white text-sm">← Dossiers</Link>
            <div>
              <h1 className="font-bold">{dossier.firstName || dossier.email}</h1>
              <p className="text-blue-300 text-xs">{dossier.email} • {dossier.insurerName || 'Mutuelle inconnue'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <a href={`/dossier/${dossier.token}`} target="_blank" rel="noreferrer" className="text-xs text-blue-300 hover:text-white">
              Page patient ↗
            </a>
            {!deleteConfirm ? (
              <button onClick={() => setDeleteConfirm(true)} className="text-xs text-red-400 hover:text-red-300">🗑 Supprimer</button>
            ) : (
              <div className="flex gap-2">
                <button onClick={handleDelete} className="text-xs bg-red-600 text-white px-3 py-1 rounded">Confirmer</button>
                <button onClick={() => setDeleteConfirm(false)} className="text-xs text-blue-300">Annuler</button>
              </div>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="max-w-6xl mx-auto px-6 flex gap-1 pb-0">
          {(['extraction', 'devis', 'resultat'] as Tab[]).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-5 py-2 text-sm font-medium rounded-t-lg transition-colors ${tab === t ? 'bg-white text-blue-900' : 'text-blue-300 hover:text-white hover:bg-blue-800'}`}
            >
              {t === 'extraction' ? '📊 Extraction IA' : t === 'devis' ? '📝 Devis' : '💰 Résultat patient'}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-6">

        {/* ── Tab: Extraction ─────────────────────────────────────── */}
        {tab === 'extraction' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: doc info */}
            <div className="space-y-4">
              <div className="card">
                <h3 className="section-title">📄 Document déposé</h3>
                <p className="text-sm text-slate-600">{dossier.documents.length} document(s) reçu(s)</p>
                <p className="text-xs text-slate-400 mt-1">
                  Visualisation inline à venir – fichier stocké de façon sécurisée.
                </p>
                <div className="mt-3 bg-slate-50 rounded-lg p-3 text-xs text-slate-500 font-mono">
                  {dossier.documents.map(d => (
                    <div key={d.id}>{d.mimeType} • {d.storagePath.split('/').pop()}</div>
                  ))}
                </div>
              </div>

              {!extraction && (
                <div className="card text-center py-8 text-slate-400">
                  <span className="text-3xl">⏳</span>
                  <p className="mt-2">Extraction IA en cours…</p>
                </div>
              )}
            </div>

            {/* Right: extraction results */}
            {extraction && (
              <div className="space-y-4">
                <div className="card">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="section-title mb-0">🤖 Résultat extraction IA</h3>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500">Score: {extraction.overallConfidence}%</span>
                      {extraction.isValidated && <span className="badge-green">✅ Validé</span>}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <div className="bg-slate-50 rounded p-2 text-xs">
                      <p className="text-slate-400">OCR qualité</p>
                      <p className="font-semibold">{extraction.ocrQuality}%</p>
                    </div>
                    <div className="bg-slate-50 rounded p-2 text-xs">
                      <p className="text-slate-400">Extraction</p>
                      <p className="font-semibold">{extraction.extractionQuality}%</p>
                    </div>
                  </div>

                  <pre className="text-xs text-slate-600 whitespace-pre-wrap bg-slate-50 rounded p-3 max-h-40 overflow-auto">
                    {extraction.summaryText}
                  </pre>

                  {extraction.uncertainties.length > 0 && (
                    <div className="mt-3 bg-yellow-50 border border-yellow-200 rounded p-3">
                      <p className="text-xs font-medium text-yellow-800 mb-1">⚠️ Incertitudes à vérifier:</p>
                      <ul className="text-xs text-yellow-700 list-disc list-inside space-y-0.5">
                        {extraction.uncertainties.map((u, i) => <li key={i}>{u}</li>)}
                      </ul>
                    </div>
                  )}

                  {!extraction.isValidated && (
                    <button onClick={validateExtraction} className="btn-secondary w-full mt-3 text-sm py-2">
                      ✅ Valider l'extraction
                    </button>
                  )}
                </div>

                {/* Raw JSON viewer */}
                <div className="card">
                  <h3 className="text-sm font-semibold text-slate-600 mb-2">JSON extrait (lecture seule)</h3>
                  <pre className="text-xs bg-slate-900 text-green-400 p-4 rounded-lg overflow-auto max-h-60 font-mono">
                    {JSON.stringify(extraction.rawJson, null, 2)}
                  </pre>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Tab: Devis ──────────────────────────────────────────── */}
        {tab === 'devis' && (
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="section-title mb-0">📝 Plan de traitement</h3>
              {!extraction && (
                <div className="text-xs text-orange-600 bg-orange-50 px-3 py-1 rounded">
                  ⚠️ Extraction non disponible – estimation sans données mutuelle
                </div>
              )}
            </div>

            <input
              className="input mb-4 w-64"
              placeholder="Nom du plan"
              value={planName}
              onChange={e => setPlanName(e.target.value)}
            />

            {/* Lines table */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm mb-3">
                <thead>
                  <tr className="bg-slate-50 border-b">
                    <th className="text-left px-2 py-2 font-medium text-slate-600">Acte / Libellé</th>
                    <th className="text-left px-2 py-2 font-medium text-slate-600 w-36">Catégorie</th>
                    <th className="text-left px-2 py-2 font-medium text-slate-600 w-16">Qté</th>
                    <th className="text-left px-2 py-2 font-medium text-slate-600 w-24">P.U. (€)</th>
                    <th className="text-left px-2 py-2 font-medium text-slate-600 w-24">Total</th>
                    <th className="text-left px-2 py-2 w-8"></th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line, i) => (
                    <tr key={line.id} className="border-b border-slate-100">
                      <td className="px-2 py-2">
                        <input
                          className="input text-sm py-1.5"
                          placeholder="Couronne céramo-métallique…"
                          value={line.label}
                          onChange={e => updateLine(i, 'label', e.target.value)}
                        />
                      </td>
                      <td className="px-2 py-2">
                        <select
                          className="input text-sm py-1.5"
                          value={line.category}
                          onChange={e => updateLine(i, 'category', e.target.value as TreatmentCategory)}
                        >
                          {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                        </select>
                      </td>
                      <td className="px-2 py-2">
                        <input
                          className="input text-sm py-1.5 text-center"
                          type="number"
                          min="1"
                          value={line.quantity}
                          onChange={e => updateLine(i, 'quantity', Number(e.target.value))}
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          className="input text-sm py-1.5 text-right"
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.unitPrice}
                          onChange={e => updateLine(i, 'unitPrice', Number(e.target.value))}
                        />
                      </td>
                      <td className="px-2 py-2">
                        <span className="font-medium text-slate-800">{fmt(line.totalPrice)}</span>
                      </td>
                      <td className="px-2 py-2">
                        <button
                          onClick={() => setLines(l => l.filter((_, idx) => idx !== i))}
                          className="text-red-400 hover:text-red-600 text-lg leading-none"
                          disabled={lines.length <= 1}
                        >×</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between">
              <button onClick={() => setLines(l => [...l, emptyLine()])} className="btn-secondary text-sm py-2">
                + Ajouter une ligne
              </button>
              <div className="text-right">
                <p className="text-sm text-slate-500">Total devis</p>
                <p className="text-2xl font-bold text-blue-900">{fmt(totalDevis)}</p>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t flex justify-end">
              <button
                onClick={savePlan}
                disabled={saving || lines.every(l => !l.label)}
                className="btn-primary"
              >
                {saving ? 'Calcul…' : saved ? '✅ Sauvegardé !' : '💾 Sauvegarder et calculer l\'estimation'}
              </button>
            </div>
          </div>
        )}

        {/* ── Tab: Résultat patient ──────────────────────────────── */}
        {tab === 'resultat' && (
          <div className="space-y-6">
            {!estimate ? (
              <div className="card text-center py-16 text-slate-400">
                <span className="text-4xl">💬</span>
                <h3 className="text-lg font-semibold text-slate-600 mt-4">Pas encore d'estimation</h3>
                <p className="text-sm mt-2">Créez un devis dans l'onglet "Devis" pour générer l'estimation.</p>
                <button onClick={() => setTab('devis')} className="btn-primary mt-6">
                  Aller au devis →
                </button>
              </div>
            ) : (
              <>
                {/* Summary cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="card text-center">
                    <p className="text-xs text-slate-500 mb-1">Total devis</p>
                    <p className="text-2xl font-bold text-slate-800">{fmt(latestPlan.totalEur)}</p>
                  </div>
                  <div className="card text-center border-green-200 bg-green-50">
                    <p className="text-xs text-slate-500 mb-1">Remboursement mutuelle estimé</p>
                    <p className="text-xl font-bold text-green-700">{fmt(estimate.reimbursementMin)}</p>
                    <p className="text-xs text-slate-400">à {fmt(estimate.reimbursementMax)}</p>
                  </div>
                  <div className={`card text-center ${racColor(Math.round(((estimate.racMin + estimate.racMax) / 2 / latestPlan.totalEur) * 100))}`}>
                    <p className="text-xs text-slate-500 mb-1">Reste à charge patient</p>
                    <p className="text-xl font-bold">{fmt(estimate.racMin)}</p>
                    <p className="text-xs text-slate-400">à {fmt(estimate.racMax)}</p>
                  </div>
                </div>

                {/* Confidence */}
                <div className="card">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="text-sm font-medium text-slate-700">Fiabilité de l'estimation:</span>
                    <div className="flex-1 bg-slate-200 rounded-full h-3">
                      <div
                        className={`h-3 rounded-full ${estimate.confidenceScore >= 70 ? 'bg-green-500' : estimate.confidenceScore >= 40 ? 'bg-orange-400' : 'bg-red-400'}`}
                        style={{ width: `${estimate.confidenceScore}%` }}
                      />
                    </div>
                    <span className="text-sm font-bold">{estimate.confidenceScore}%</span>
                  </div>
                  {estimate.recommendations.length > 0 && (
                    <div className="mt-3 space-y-1">
                      {estimate.recommendations.map((r, i) => (
                        <p key={i} className="text-sm bg-slate-50 rounded px-3 py-2">{r}</p>
                      ))}
                    </div>
                  )}
                </div>

                {/* Line breakdown */}
                <div className="card">
                  <h3 className="section-title">Détail par acte</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b">
                          <th className="text-left px-3 py-2">Acte</th>
                          <th className="text-right px-3 py-2">Total</th>
                          <th className="text-right px-3 py-2">Remb. min</th>
                          <th className="text-right px-3 py-2">Remb. max</th>
                          <th className="text-right px-3 py-2">RAC min</th>
                          <th className="text-right px-3 py-2">RAC max</th>
                          <th className="text-right px-3 py-2">Confiance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(estimate.breakdown as EstimateBreakdown).lines.map((l, i) => (
                          <tr key={i} className="border-b border-slate-100">
                            <td className="px-3 py-2">
                              <p className="font-medium">{l.label}</p>
                              <p className="text-slate-400">{l.category}</p>
                              {l.rulesApplied.map((r, j) => (
                                <p key={j} className="text-blue-600 text-xs">{r}</p>
                              ))}
                              {l.missingInfo.map((m, j) => (
                                <p key={j} className="text-orange-500 text-xs">⚠️ {m}</p>
                              ))}
                            </td>
                            <td className="px-3 py-2 text-right font-medium">{fmt(l.totalPrice)}</td>
                            <td className="px-3 py-2 text-right text-green-700">{fmt(l.reimbursementMin)}</td>
                            <td className="px-3 py-2 text-right text-green-700">{fmt(l.reimbursementMax)}</td>
                            <td className="px-3 py-2 text-right">{fmt(l.racMin)}</td>
                            <td className="px-3 py-2 text-right">{fmt(l.racMax)}</td>
                            <td className="px-3 py-2 text-right">
                              <span className={l.confidence >= 70 ? 'text-green-600' : l.confidence >= 40 ? 'text-orange-500' : 'text-red-500'}>
                                {l.confidence}%
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex gap-3 justify-end">
                  <a
                    href={`/dossier/${dossier.token}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary text-sm py-2"
                  >
                    👁 Page patient ↗
                  </a>
                  <a
                    href={`/api/pdf/${dossier.token}`}
                    download
                    className="btn-primary text-sm py-2"
                  >
                    📥 Télécharger PDF
                  </a>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
