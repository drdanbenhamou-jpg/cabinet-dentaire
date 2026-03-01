'use client';
// src/app/dentiste/dossiers/page.tsx
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface DossierSummary {
  id: string;
  email: string;
  firstName?: string;
  insurerName?: string;
  status: string;
  confidenceScore?: number;
  documentsCount: number;
  createdAt: string;
}

const STATUS_CONFIG: Record<string, { label: string; cls: string }> = {
  PENDING: { label: 'En attente', cls: 'badge-gray' },
  PROCESSING: { label: 'Analyse IA…', cls: 'badge-blue' },
  EXTRACTED: { label: 'Analysé', cls: 'badge-blue' },
  MANUAL_REVIEW: { label: '⚠️ À valider', cls: 'badge-orange' },
  COMPLETE: { label: '✅ Complet', cls: 'badge-green' },
  ERROR: { label: '❌ Erreur', cls: 'badge-red' },
};

export default function DossierListPage() {
  const router = useRouter();
  const [dossiers, setDossiers] = useState<DossierSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetch('/api/dentist/dossiers')
      .then(r => {
        if (r.status === 401) { router.push('/dentiste'); return null; }
        return r.json();
      })
      .then(data => {
        if (data?.success) setDossiers(data.data);
      })
      .finally(() => setLoading(false));
  }, [router]);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/dentiste');
  }

  const filtered = dossiers.filter(d =>
    !search || d.email.includes(search) || d.firstName?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Sidebar-style header */}
      <div className="bg-blue-900 text-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🦷</span>
            <div>
              <h1 className="font-bold text-lg">CabinetSync</h1>
              <p className="text-blue-300 text-xs">Dashboard Dentiste</p>
            </div>
          </div>
          <nav className="flex items-center gap-6 text-sm">
            <Link href="/dentiste/dossiers" className="text-white font-medium border-b-2 border-white pb-0.5">
              Dossiers
            </Link>
            <button onClick={handleLogout} className="text-blue-300 hover:text-white transition">
              Déconnexion
            </button>
          </nav>
        </div>
      </div>

      <main className="max-w-6xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-slate-800">Dossiers Patients</h2>
          <div className="flex items-center gap-3">
            <input
              className="input w-60"
              placeholder="Rechercher email, prénom…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            <span className="text-sm text-slate-500">{filtered.length} dossier{filtered.length > 1 ? 's' : ''}</span>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-20">
            <div className="w-10 h-10 border-4 border-blue-800 border-t-transparent rounded-full animate-spin mx-auto" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="card text-center py-16 text-slate-400">
            <span className="text-4xl">📭</span>
            <p className="mt-4">Aucun dossier pour l'instant.</p>
            <p className="text-sm mt-1">Les patients arrivent via la page publique.</p>
          </div>
        ) : (
          <div className="card p-0 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left px-4 py-3 font-semibold text-slate-600">Patient</th>
                  <th className="text-left px-4 py-3 font-semibold text-slate-600">Mutuelle</th>
                  <th className="text-left px-4 py-3 font-semibold text-slate-600">Statut</th>
                  <th className="text-left px-4 py-3 font-semibold text-slate-600">Confiance</th>
                  <th className="text-left px-4 py-3 font-semibold text-slate-600">Date</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((d, i) => {
                  const cfg = STATUS_CONFIG[d.status] || { label: d.status, cls: 'badge-gray' };
                  return (
                    <tr key={d.id} className={`border-b border-slate-100 hover:bg-blue-50 transition-colors ${i % 2 === 1 ? 'bg-slate-50/50' : ''}`}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{d.firstName || '—'}</p>
                        <p className="text-slate-400 text-xs">{d.email}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{d.insurerName || '—'}</td>
                      <td className="px-4 py-3">
                        <span className={cfg.cls}>{cfg.label}</span>
                      </td>
                      <td className="px-4 py-3">
                        {d.confidenceScore !== null && d.confidenceScore !== undefined ? (
                          <div className="flex items-center gap-2">
                            <div className="w-16 bg-slate-200 rounded-full h-1.5">
                              <div
                                className={`h-1.5 rounded-full ${d.confidenceScore >= 70 ? 'bg-green-500' : d.confidenceScore >= 40 ? 'bg-orange-400' : 'bg-red-400'}`}
                                style={{ width: `${d.confidenceScore}%` }}
                              />
                            </div>
                            <span className="text-xs text-slate-500">{d.confidenceScore}%</span>
                          </div>
                        ) : <span className="text-slate-300 text-xs">—</span>}
                      </td>
                      <td className="px-4 py-3 text-slate-500 text-xs">
                        {new Date(d.createdAt).toLocaleDateString('fr-FR')}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/dentiste/dossiers/${d.id}`}
                          className="text-blue-700 hover:text-blue-900 font-medium text-xs"
                        >
                          Ouvrir →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
