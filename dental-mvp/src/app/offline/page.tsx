// src/app/offline/page.tsx
export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 to-slate-900 flex items-center justify-center p-4">
      <div className="text-center text-white max-w-sm">
        <div className="text-8xl mb-6">🦷</div>
        <h1 className="text-2xl font-bold mb-3">Vous êtes hors ligne</h1>
        <p className="text-blue-200 mb-8 text-sm leading-relaxed">
          Pas de connexion internet détectée. Reconnectez-vous pour accéder à votre dossier ou déposer un document.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="bg-white text-blue-900 font-semibold px-6 py-3 rounded-xl hover:bg-blue-50 transition-colors"
        >
          🔄 Réessayer
        </button>
        <p className="text-blue-300 text-xs mt-6">
          Cabinet Dentaire – CabinetSync
        </p>
      </div>
    </div>
  );
}
