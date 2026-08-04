import React, { useEffect, useState } from 'react';
import { Download, X, Smartphone, Check, Share } from 'lucide-react';

export default function InstallPWA() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    // Check if already running in standalone mode (installed as PWA)
    const isAppInstalled = 
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;

    if (isAppInstalled) {
      setIsStandalone(true);
      return;
    }

    // Detect iOS
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIosDevice);

    // Listen for Chrome / Android / Desktop install prompt
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowBanner(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // If iOS and not installed, show banner after brief delay
    if (isIosDevice && !isAppInstalled) {
      const timer = setTimeout(() => setShowBanner(true), 3000);
      return () => clearTimeout(timer);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      console.log('User accepted the PWA install prompt');
      setShowBanner(false);
    }
    setDeferredPrompt(null);
  };

  if (isStandalone || !showBanner) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:bottom-6 md:max-w-md z-50 animate-in slide-in-from-bottom-5 duration-500">
      <div className="bg-[#1A1A19] text-white p-4 sm:p-5 rounded-3xl shadow-2xl border border-white/10 relative overflow-hidden backdrop-blur-xl">
        <button
          onClick={() => setShowBanner(false)}
          className="absolute top-3 right-3 p-1.5 text-white/50 hover:text-white rounded-full hover:bg-white/10 transition-colors"
          title="Fermer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-4 pr-6">
          <div className="w-12 h-12 rounded-2xl bg-[#5A5A40] flex items-center justify-center shrink-0 border border-white/20 shadow-inner">
            <Smartphone className="w-6 h-6 text-white" />
          </div>

          <div className="flex-1 min-w-0">
            <h4 className="font-bold text-sm text-white flex items-center gap-2">
              Installer l'application CaissePro
            </h4>
            <p className="text-xs text-[#8E9299] mt-1 leading-relaxed">
              Installez CaissePro sur votre écran d'accueil pour un accès instantané et hors-ligne rapide.
            </p>

            {deferredPrompt ? (
              <button
                onClick={handleInstallClick}
                className="mt-3 w-full sm:w-auto bg-[#5A5A40] hover:bg-[#6b6b4d] text-white px-5 py-2.5 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Installer maintenant
              </button>
            ) : isIOS ? (
              <div className="mt-2.5 p-2.5 bg-white/5 rounded-xl border border-white/10 text-[11px] text-white/80 space-y-1">
                <p className="flex items-center gap-1.5 font-medium">
                  <Share className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  Appuyez sur <span className="font-bold text-white">Partager</span> dans Safari
                </p>
                <p className="flex items-center gap-1.5 font-medium">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  Puis sélectionnez <span className="font-bold text-white">Sur l'écran d'accueil</span>
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
