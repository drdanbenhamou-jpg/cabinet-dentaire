'use client';
// src/components/patient/PaymentPlanWidget.tsx
import { useState } from 'react';
import { computeSchedule } from '@/lib/stripe';

interface Props {
  token: string;
  estimateId: string;
  racMin: number;
  racMax: number;
}

const INSTALLMENT_OPTIONS = [
  { value: 3 as const, label: '3 fois', icon: '⚡', desc: 'Mensualités sur 3 mois' },
  { value: 6 as const, label: '6 fois', icon: '📅', desc: 'Mensualités sur 6 mois' },
  { value: 10 as const, label: '10 fois', icon: '🗓️', desc: 'Mensualités sur 10 mois' },
];

const fmt = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' €';
const fmtDate = (d: Date | string) =>
  new Date(d).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });

export default function PaymentPlanWidget({ token, estimateId, racMin, racMax }: Props) {
  const racAvg = Math.round(((racMin + racMax) / 2) * 100) / 100;
  const [selected, setSelected] = useState<3 | 6 | 10>(3);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showSchedule, setShowSchedule] = useState(false);

  const schedule = computeSchedule(racAvg, selected);

  async function handlePay() {
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`/api/patients/dossier/${token}/payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ installments: selected, estimateId }),
      });
      const data = await res.json();

      if (!data.success) {
        setError(data.error || 'Erreur');
        return;
      }

      if (data.data.simulated) {
        // Mode simulation (pas de Stripe configuré)
        alert(`✅ SIMULATION : Échéancier créé – ${selected}x ${fmt(data.data.installmentEur)}/mois\n\nEn production, vous seriez redirigé vers Stripe pour payer le premier versement.`);
        return;
      }

      // Redirect to Stripe Checkout
      window.location.href = data.data.checkoutUrl;
    } catch {
      setError('Erreur réseau. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  }

  if (racAvg <= 0) {
    return (
      <div className="card bg-green-50 border-green-200 text-center">
        <span className="text-3xl">🎉</span>
        <p className="font-semibold text-green-800 mt-2">Reste à charge nul !</p>
        <p className="text-sm text-green-700">Votre mutuelle couvre l'intégralité du traitement (estimation).</p>
      </div>
    );
  }

  return (
    <div className="card">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-xl">💳</div>
        <div>
          <h3 className="font-bold text-slate-800">Facilités de paiement</h3>
          <p className="text-xs text-slate-500">Étalez votre reste à charge sans frais supplémentaires</p>
        </div>
      </div>

      {/* RAC amount */}
      <div className="bg-slate-50 rounded-lg p-3 mb-4 text-center">
        <p className="text-xs text-slate-500 mb-1">Reste à charge estimé à régler</p>
        <p className="text-2xl font-bold text-slate-800">{fmt(racAvg)}</p>
        <p className="text-xs text-slate-400">({fmt(racMin)} – {fmt(racMax)})</p>
      </div>

      {/* Options */}
      <p className="text-sm font-medium text-slate-700 mb-3">Choisissez votre formule :</p>
      <div className="grid grid-cols-3 gap-3 mb-4">
        {INSTALLMENT_OPTIONS.map(opt => {
          const monthlyAmt = Math.round((racAvg / opt.value) * 100) / 100;
          const isSelected = selected === opt.value;
          return (
            <button
              key={opt.value}
              onClick={() => { setSelected(opt.value); setShowSchedule(false); }}
              className={`p-3 rounded-xl border-2 text-center transition-all ${
                isSelected
                  ? 'border-blue-600 bg-blue-50 shadow-sm'
                  : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50'
              }`}
            >
              <span className="text-xl block mb-1">{opt.icon}</span>
              <p className={`font-bold text-lg ${isSelected ? 'text-blue-700' : 'text-slate-700'}`}>
                {fmt(monthlyAmt)}
              </p>
              <p className={`text-xs ${isSelected ? 'text-blue-600' : 'text-slate-500'}`}>
                {opt.label}
              </p>
            </button>
          );
        })}
      </div>

      {/* Schedule preview */}
      <button
        onClick={() => setShowSchedule(!showSchedule)}
        className="text-xs text-blue-600 hover:text-blue-800 mb-3 flex items-center gap-1"
      >
        {showSchedule ? '▲' : '▼'} Voir l'échéancier détaillé
      </button>

      {showSchedule && (
        <div className="bg-slate-50 rounded-lg p-3 mb-4">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="text-left py-1 text-slate-500">#</th>
                <th className="text-left py-1 text-slate-500">Échéance</th>
                <th className="text-right py-1 text-slate-500">Montant</th>
                <th className="text-right py-1 text-slate-500">Statut</th>
              </tr>
            </thead>
            <tbody>
              {schedule.map(s => (
                <tr key={s.num} className={`border-b border-slate-100 ${s.num === 1 ? 'font-medium' : ''}`}>
                  <td className="py-1.5 text-slate-600">{s.num}</td>
                  <td className="py-1.5 text-slate-700">{fmtDate(s.dueDate)}</td>
                  <td className="py-1.5 text-right font-medium">{fmt(s.amountEur)}</td>
                  <td className="py-1.5 text-right">
                    {s.num === 1
                      ? <span className="badge-blue">À payer maintenant</span>
                      : <span className="badge-gray">À venir</span>
                    }
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-300">
                <td colSpan={2} className="py-1.5 font-semibold text-slate-700">Total</td>
                <td className="py-1.5 text-right font-bold">{fmt(racAvg)}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* Legal notice */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4 text-xs text-yellow-800">
        ⚠️ <strong>Important :</strong> Ce paiement correspond au reste à charge <em>estimé</em>. Le montant exact sera confirmé après la Prise En Charge officielle de votre mutuelle. Seul le 1er versement est encaissé maintenant.
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700 mb-3">
          ⚠️ {error}
        </div>
      )}

      {/* CTA */}
      <button
        onClick={handlePay}
        disabled={loading}
        className="btn-primary w-full text-base py-3 flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
            Redirection vers le paiement…
          </>
        ) : (
          <>💳 Payer le 1er versement — {fmt(schedule[0].amountEur)}</>
        )}
      </button>

      <p className="text-center text-xs text-slate-400 mt-3">
        🔒 Paiement sécurisé par Stripe • Données bancaires jamais stockées sur nos serveurs
      </p>
    </div>
  );
}
