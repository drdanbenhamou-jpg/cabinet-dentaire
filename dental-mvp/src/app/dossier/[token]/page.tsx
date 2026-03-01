'use client';
// src/app/dossier/[token]/page.tsx
import { useEffect, useState, Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import type { EstimateBreakdown } from '@/types';
import dynamic from 'next/dynamic';

const PaymentPlanWidget = dynamic(() => import('@/components/patient/PaymentPlanWidget'), { ssr: false });

interface DossierData {
  id: string;
  status: string;
  insurerName?: string;
  contractName?: string;
  createdAt: string;
  extraction?: {
    summaryText: string;
    overallConfidence: number;
    uncertainties: string[];
  };
  treatmentPlan?: {
    name: string;
    totalEur: number;
  };
  estimate?: {
    id: string;
    reimbursementMin: number;
    reimbursementMax: number;
    racMin: number;
    racMax: number;
    confidenceScore: number;
    breakdown: EstimateBreakdown;
    recommendations: string[];
  };
}

function statusLabel(s: string): { text: string; cls: string } {
  const map: Record<string, { text: string; cls: string }> = {
    PENDING: { text: 'En attente', cls: 'badge-gray' },
    PROCESSING: { text: 'Analyse en cours…', cls: 'badge-blue' },
    EXTRACTED: { text: 'Document analysé', cls: 'badge-blue' },
    MANUAL_REVIEW: { text: 'Vérification manuelle', cls: 'badge-orange' },
    COMPLETE: { text: 'Estimation prête', cls: 'badge-green' },
    ERROR: { text: 'Erreur', cls: 'badge-red' },
  };
  return map[s] || { text: s, cls: 'badge-gray' };
}

function racColor(racPct: number) {
  if (racPct <= 20) return { bg: 'bg-green-50 border-green-200', text: 'text-green-700', label: '✅ Bon remboursement' };
  if (racPct <= 50) return { bg: 'bg-orange-50 border-orange-200', text: 'text-orange-700', label: '⚠️ Remboursement partiel' };
  return { bg: 'bg-red-50 border-red-200', text: 'text-red-700', label: '🔴 Reste à charge important' };
}

const fmt = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' €';

function PaymentStatus() {
  const searchParams = useSearchParams();
  const paiement = searchParams.get('paiement');

  if (paiement === 'succes') return (
    <div className="card bg-green-50 border-2 border-green-300 text-center mb-4">
      <span className="text-4xl">🎉</span>
      <h3 className="font-bold text-green-800 mt-2">Premier versement confirmé !</h3>
      <p className="text-sm text-green-700">Vous recevrez un email de confirmation. Les prochaines mensualités seront prélevées automatiquement.</p>
    </div>
  );

  if (paiement === 'annule') return (
    <div className="card bg-orange-50 border border-orange-200 text-center mb-4">
      <span className="text-2xl">↩️</span>
      <p className="text-orange-700 font-medium mt-1">Paiement annulé</p>
      <p className="text-sm text-orange-600">Vous pouvez relancer le paiement à tout moment.</p>
    </div>
  );

  if (paiement === 'simule') return (
    <div className="card bg-blue-50 border border-blue-200 text-center mb-4">
      <span className="text-2xl">🧪</span>
      <p className="text-blue-700 font-medium mt-1">Mode simulation activé</p>
      <p className="text-sm text-blue-600">Configurez STRIPE_SECRET_KEY pour activer les paiements réels.</p>
    </div>
  );

  return null;
}

export default function DossierPage() {
  const { token } = useParams();
  const [data, setData] = useState<DossierData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showPayment, setShowPayment] = useState(false);

  useEffect(() => {
    fetch(`/api/patients/dossier/${token}`)
      .then(r => r.json())
      .then(r => {
        if (r.success) setData(r.data);
        else setError(r.error || 'Dossier introuvable');
      })
      .catch(() => setError('Erreur réseau'))
      .finally(() => setLoading(false));
  }, [token]);

  useEffect(() => {
    if (data?.status === 'PROCESSING') {
      const t = setTimeout(() => {
        fetch(`/api/patients/dossier/${token}`)
          .then(r => r.json())
          .then(r => r.success && setData(r.data));
      }, 5000);
      return () => clearTimeout(t);
    }
  }, [data?.status, token]);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="text-center">
        <div className="w-12 h-12 border-4 border-blue-800 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-slate-600">Chargement de votre dossier…</p>
      </div>
    </div>
  );

  if (error) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="card max-w-md text-center">
        <span className="text-4xl">⚠️</span>
        <h2 className="text-xl font-bold mt-4 mb-2">Dossier introuvable</h2>
        <p className="text-slate-600 text-sm">{error}</p>
        <p className="text-slate-400 text-xs mt-4">Le lien a peut-être expiré (validité 7 jours). Contactez le cabinet.</p>
      </div>
    </div>
  );

  const est = data?.estimate;
  const avgRac = est ? (est.racMin + est.racMax) / 2 : 0;
  const racPct = est && data?.treatmentPlan ? Math.round((avgRac / data.treatmentPlan.totalEur) * 100) : 0;
  const colors = racColor(racPct);
  const { text: statusText, cls: statusCls } = statusLabel(data?.status || '');

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100">
      <header className="bg-blue-900 text-white py-4 px-6">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-xl font-bold">🦷 Cabinet Dentaire</h1>
          <p className="text-blue-200 text-sm">Votre estimation de remboursement</p>
        </div>
      </header>

      <main className="max-w-2xl mx-auto py-8 px-4 space-y-6">

        {/* Payment status banner */}
        <Suspense fallback={null}>
          <PaymentStatus />
        </Suspense>

        {/* Status */}
        <div className="card">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold text-slate-700">Statut de votre dossier</h2>
            <span className={statusCls}>{statusText}</span>
          </div>
          {data?.insurerName && (
            <p className="text-sm text-slate-600">
              Mutuelle: <strong>{data.insurerName}</strong>
              {data.contractName ? ` – ${data.contractName}` : ''}
            </p>
          )}
          {data?.status === 'PROCESSING' && (
            <p className="text-sm text-blue-600 mt-2">⏳ Analyse IA en cours, veuillez patienter…</p>
          )}
          {data?.status === 'MANUAL_REVIEW' && (
            <p className="text-sm text-orange-600 mt-2">Le cabinet vérifie votre document manuellement. Vous serez contacté(e) rapidement.</p>
          )}
        </div>

        {/* Extraction summary */}
        {data?.extraction && (
          <div className="card">
            <h3 className="section-title">📊 Résumé de vos garanties détectées</h3>
            <pre className="text-sm text-slate-600 whitespace-pre-wrap font-sans bg-slate-50 rounded-lg p-3">
              {data.extraction.summaryText}
            </pre>
            <div className="mt-3 flex items-center gap-2">
              <span className="text-xs text-slate-500">Fiabilité extraction:</span>
              <div className="flex-1 bg-slate-200 rounded-full h-2">
                <div
                  className={`h-2 rounded-full ${data.extraction.overallConfidence >= 70 ? 'bg-green-500' : data.extraction.overallConfidence >= 40 ? 'bg-orange-400' : 'bg-red-400'}`}
                  style={{ width: `${data.extraction.overallConfidence}%` }}
                />
              </div>
              <span className="text-xs font-medium">{data.extraction.overallConfidence}%</span>
            </div>
            {data.extraction.uncertainties.length > 0 && (
              <div className="mt-3 bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <p className="text-xs font-medium text-yellow-800 mb-1">⚠️ Points à vérifier:</p>
                <ul className="text-xs text-yellow-700 space-y-0.5 list-disc list-inside">
                  {data.extraction.uncertainties.map((u, i) => <li key={i}>{u}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Estimate */}
        {est && data?.treatmentPlan && (
          <>
            <div className={`card border-2 ${colors.bg}`}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="section-title mb-0">💰 Estimation de remboursement</h3>
                <span className={`text-sm font-medium ${colors.text}`}>{colors.label}</span>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-4">
                <div className="text-center p-3 bg-white/70 rounded-lg border">
                  <p className="text-xs text-slate-500 mb-1">Total devis</p>
                  <p className="text-xl font-bold text-slate-800">{fmt(data.treatmentPlan.totalEur)}</p>
                </div>
                <div className="text-center p-3 bg-green-50 rounded-lg border border-green-200">
                  <p className="text-xs text-slate-500 mb-1">Remboursement estimé</p>
                  <p className="text-base font-bold text-green-700">{fmt(est.reimbursementMin)}</p>
                  <p className="text-xs text-slate-400">à {fmt(est.reimbursementMax)}</p>
                </div>
                <div className={`text-center p-3 rounded-lg border ${colors.bg}`}>
                  <p className="text-xs text-slate-500 mb-1">Reste à charge</p>
                  <p className={`text-base font-bold ${colors.text}`}>{fmt(est.racMin)}</p>
                  <p className="text-xs text-slate-400">à {fmt(est.racMax)}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 mb-3">
                <span className="text-xs text-slate-500">Fiabilité:</span>
                <div className="flex-1 bg-slate-200 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full ${est.confidenceScore >= 70 ? 'bg-green-500' : est.confidenceScore >= 40 ? 'bg-orange-400' : 'bg-red-400'}`}
                    style={{ width: `${est.confidenceScore}%` }}
                  />
                </div>
                <span className="text-xs">{est.confidenceScore}%</span>
              </div>
            </div>

            {/* Recommendations */}
            {est.recommendations.length > 0 && (
              <div className="card">
                <h3 className="section-title">📌 Recommandations</h3>
                <ul className="space-y-2">
                  {est.recommendations.map((r, i) => (
                    <li key={i} className="text-sm text-slate-700 bg-slate-50 rounded-lg p-3">{r}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3 justify-center">
              <a
                href={`/api/pdf/${token}`}
                className="btn-secondary inline-flex items-center gap-2 text-sm"
                download
              >
                📥 Télécharger PDF
              </a>
              {!showPayment && (
                <button
                  onClick={() => setShowPayment(true)}
                  className="btn-primary inline-flex items-center gap-2 text-sm"
                >
                  💳 Payer en plusieurs fois
                </button>
              )}
            </div>

            {/* Payment widget */}
            {showPayment && (
              <PaymentPlanWidget
                token={String(token)}
                estimateId={est.id}
                racMin={est.racMin}
                racMax={est.racMax}
              />
            )}
          </>
        )}

        {/* Waiting state */}
        {!est && data?.status !== 'ERROR' && (
          <div className="card text-center py-12">
            <span className="text-4xl">⏳</span>
            <h3 className="text-lg font-semibold mt-4 mb-2">Estimation en préparation</h3>
            <p className="text-slate-600 text-sm">
              Notre cabinet analyse votre document et prépare votre devis.<br/>
              Vous serez notifié(e) par email dès que votre estimation sera disponible.
            </p>
          </div>
        )}

        {/* Legal disclaimer */}
        <div className="text-center text-xs text-slate-400 pb-8">
          <p>⚠️ <strong>Estimation non contractuelle.</strong></p>
          <p>Seule votre mutuelle confirme les montants via une Prise En Charge (PEC) officielle.</p>
          <p className="mt-1">Vos données sont supprimées automatiquement après 90 jours (RGPD).</p>
        </div>
      </main>
    </div>
  );
}
