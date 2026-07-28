import React, { useState, useEffect } from 'react';
import { useOrganization } from '../hooks/useOrganization';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatCurrency, cn } from '../lib/utils';
import { Check, Zap, Crown, Loader2, CreditCard, Mail, BadgeCheck, Headphones, PhoneCall, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';

// Kkiapay global typing
declare global {
  interface Window {
    openKkiapayWidget: (config: any) => void;
    addKkiapayListener: (event: string, callback: (payload: any) => void) => void;
    removeKkiapayListener: (event: string) => void;
  }
}

export default function Subscription() {
  const { currentOrg } = useOrganization();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);

  const publicKey = (import.meta as any).env.VITE_KKIAPAY_PUBLIC_KEY || "YOUR_KKIAPAY_PUBLIC_KEY";
  const envSandbox = (import.meta as any).env.VITE_KKIAPAY_SANDBOX;

  // Auto-detect sandbox status:
  // 1. If VITE_KKIAPAY_SANDBOX is explicitly "false", set sandbox to false
  // 2. If public key contains "live" or starts with "live_" / "pk_live_", set sandbox to false
  // 3. Otherwise default to true (sandbox mode)
  const isSandbox = (() => {
    if (envSandbox === "false") return false;
    if (envSandbox === "true") return true;
    if (typeof publicKey === 'string' && (publicKey.toLowerCase().includes('live'))) return false;
    return true;
  })();

  const PLANS = [
    {
      id: 'free',
      name: t('subscription.plans.free.name'),
      price: 0,
      icon: Zap,
      description: t('subscription.plans.free.description'),
      features: t('subscription.plans.free.features', { returnObjects: true }) as string[],
      color: 'text-[#8E9299]',
      bg: 'bg-white'
    },
    {
      id: 'standard',
      name: t('subscription.plans.standard.name'),
      price: 5000,
      icon: Crown,
      description: t('subscription.plans.standard.description'),
      features: t('subscription.plans.standard.features', { returnObjects: true }) as string[],
      color: 'text-amber-600',
      bg: 'bg-amber-50',
      popular: true
    },
    {
      id: 'premium',
      name: t('subscription.plans.premium.name'),
      price: 12000,
      icon: Crown,
      description: t('subscription.plans.premium.description'),
      features: t('subscription.plans.premium.features', { returnObjects: true }) as string[],
      color: 'text-[#5A5A40]',
      bg: 'bg-[#F5F5F0]'
    }
  ];

  const [phoneCopied, setPhoneCopied] = useState(false);

  const handleCallSupport = () => {
    const rawPhone = '002290169457621';
    const formattedPhone = '+229 01 69 45 76 21';
    
    // Trigger tel link
    window.location.href = `tel:+2290169457621`;
    
    // Copy to clipboard
    navigator.clipboard.writeText(formattedPhone);
    setPhoneCopied(true);
    setTimeout(() => setPhoneCopied(false), 3000);
  };

  useEffect(() => {
    const handleSuccess = async (response: any) => {
      console.log("Kkiapay Success Payload:", response);
      // Kkiapay response data contains the 'data' field we passed
      const rawPlanId = response.data || response.planId;
      if (!currentOrg || !rawPlanId) {
        console.error("Missing org or planId in success handler", { currentOrg, planId: rawPlanId });
        setLoading(false);
        return;
      }
      
      const planId = String(rawPlanId).toLowerCase();
      setLoading(true);
      try {
        const orgRef = doc(db, 'organizations', currentOrg.id);
        const expiresAt = new Date();
        expiresAt.setMonth(expiresAt.getMonth() + 1);

        await updateDoc(orgRef, {
          plan: planId,
          subscriptionExpiresAt: expiresAt,
          updatedAt: serverTimestamp()
        });
        
        console.log("Subscription updated successfully to:", planId);
        // Loading will resolve via the onSnapshot listener in useOrganization
        setLoading(false);
        // We can still reload to ensure everything is clean, but let's see if real-time works first
        // If we reload, we might lose the "Success" state visibility if we had one
        window.location.reload();
      } catch (error) {
        console.error("Error updating subscription:", error);
        handleFirestoreError(error, OperationType.WRITE, 'organizations');
        setLoading(false);
      }
    };

    const handleFailure = (error: any) => {
      console.error("Kkiapay Failure:", error);
      setLoading(false);
    };

    window.addKkiapayListener('success', handleSuccess);
    window.addKkiapayListener('failed', handleFailure);
    
    return () => {
      window.removeKkiapayListener('success');
      window.removeKkiapayListener('failed');
    };
  }, [currentOrg]);

  const handleSubscribe = (plan: any) => {
    if (plan.id === 'free') return;
    setKeyError(null);

    if (!publicKey || publicKey === "YOUR_KKIAPAY_PUBLIC_KEY") {
      setKeyError("Clé API KKiaPay non configurée. Veuillez ajouter la variable VITE_KKIAPAY_PUBLIC_KEY dans les variables d'environnement sur Render.");
      return;
    }
    
    setLoading(true);
    
    // Safety timeout: reset loading if no response after 60s (widget closed or network issue)
    const timeout = setTimeout(() => {
      setLoading(false);
    }, 60000);

    try {
      if (typeof window.openKkiapayWidget !== 'function') {
        throw new Error("Le SDK KKiaPay n'a pas pu être chargé.");
      }

      window.openKkiapayWidget({
        amount: plan.price,
        position: 'center',
        callback: '',
        data: plan.id,
        key: publicKey,
        sandbox: isSandbox,
        name: "Caisse Pro - " + plan.name,
        planId: plan.id
      });
    } catch (err: any) {
      console.error("Failed to open Kkiapay:", err);
      setLoading(false);
      clearTimeout(timeout);
      setKeyError(err.message || "Erreur lors de l'ouverture du module de paiement.");
    }
  };

  return (
    <div className="space-y-8 sm:space-y-16 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="text-center max-w-3xl mx-auto space-y-4 sm:space-y-6 pt-6 sm:pt-10">
        <div className="inline-flex items-center gap-2 bg-emerald-50 px-3 sm:px-4 py-1.5 rounded-full border border-emerald-100 mb-2">
          <Zap className="w-3.5 h-3.5 text-emerald-500" />
          <span className="text-[8px] sm:text-[10px] font-black uppercase tracking-[0.2em] text-emerald-600">{t('subscription.evolutive_offer')}</span>
        </div>
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-[#1A1A19] tracking-tight leading-[1.1]">{t('subscription.title')}</h2>
        <p className="text-[#8E9299] text-sm sm:text-lg lg:text-xl font-medium leading-relaxed max-w-2xl mx-auto italic transition-all">
          {t('subscription.subtitle')}
        </p>

        {keyError && (
          <div className="max-w-xl mx-auto p-4 bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl flex items-start gap-3 text-left text-xs sm:text-sm animate-in fade-in slide-in-from-top-2">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Problème de configuration KKiaPay</p>
              <p className="text-amber-800 leading-normal">{keyError}</p>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 sm:gap-8 lg:gap-10 pb-8 sm:pb-12 max-w-7xl mx-auto">
        {PLANS.map((plan) => {
          const isCurrent = plan.id === (currentOrg?.plan?.toLowerCase() || 'free');
          return (
            <motion.div
              key={plan.id}
              whileHover={{ y: -8 }}
              className={cn(
                "relative bg-white p-6 lg:p-10 rounded-[32px] sm:rounded-[40px] lg:rounded-[48px] border border-[#E6E6E6] shadow-xl shadow-black/[0.01] flex flex-col h-full transition-all group overflow-hidden",
                plan.popular && "border-[#5A5A40] ring-4 sm:ring-8 ring-[#5A5A40]/5",
                isCurrent && "border-emerald-500 ring-4 sm:ring-8 ring-emerald-500/5 bg-[#FDFDFB]"
              )}
            >
            {plan.popular && !isCurrent && (
              <div className="absolute top-0 right-0 py-1 sm:py-1.5 px-6 sm:px-8 bg-[#5A5A40] text-white text-[8px] sm:text-[9px] font-black uppercase tracking-[0.3em] rotate-45 translate-x-[35px] translate-y-[15px] shadow-sm z-20">
                {t('subscription.premium_choice')}
              </div>
            )}

            {isCurrent && (
              <div className="absolute top-4 sm:top-6 right-4 sm:right-8 flex items-center gap-1 bg-emerald-500 text-white px-3 sm:px-4 py-1 rounded-full text-[8px] sm:text-[9px] font-black uppercase tracking-widest shadow-lg shadow-emerald-500/20 animate-pulse">
                <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3" strokeWidth={4} /> {t('subscription.current_plan')}
              </div>
            )}

            <div className="mb-6 sm:mb-10 relative z-10">
              <div className={cn("inline-flex p-4 sm:p-5 rounded-xl sm:rounded-[24px] mb-6 sm:mb-8 shadow-inner", plan.bg)}>
                <plan.icon className={cn("w-6 h-6 lg:w-8 lg:h-8", plan.color)} />
              </div>
              <h3 className="text-2xl lg:text-3xl font-serif font-bold text-[#1A1A19] tracking-tight">{plan.name}</h3>
              <p className="text-[#8E9299] text-xs sm:text-sm mt-2 sm:mt-3 font-medium leading-relaxed">{plan.description}</p>
            </div>

            <div className="mb-6 sm:mb-10 border-y border-[#F5F5F0] py-6 sm:py-8 group-hover:border-[#5A5A40]/20 transition-colors">
              <div className="flex items-baseline gap-1 flex-wrap">
                <span className="text-3xl sm:text-4xl lg:text-5xl font-mono font-bold tracking-tighter text-[#1A1A19]">{formatCurrency(plan.price)}</span>
                <span className="text-[#8E9299] text-[8px] sm:text-[10px] font-black uppercase tracking-widest ml-1">{t('subscription.per_month')}</span>
              </div>
            </div>

            <ul className="space-y-3 sm:space-y-5 mb-8 sm:mb-12 flex-1 relative z-10">
              {plan.features.map((feature, i) => (
                <li key={i} className="flex items-start gap-3 sm:gap-4">
                  <div className={cn(
                    "mt-1 rounded-full p-1 shadow-sm shrink-0",
                    isCurrent ? "bg-emerald-500 text-white" : "bg-emerald-50 text-emerald-600"
                  )}>
                    <Check className="w-3 sm:w-3.5 h-3 sm:h-3.5" strokeWidth={3} />
                  </div>
                  <span className="text-xs sm:text-sm text-[#1A1A19] font-bold opacity-80 leading-snug">{feature}</span>
                </li>
              ))}
            </ul>

            <button
              disabled={loading || isCurrent}
              onClick={() => handleSubscribe(plan)}
              className={cn(
                "w-full py-4 sm:py-5 rounded-2xl sm:rounded-3xl font-black uppercase tracking-[0.2em] text-[9px] sm:text-[10px] transition-all flex items-center justify-center gap-2 sm:gap-3 relative z-10",
                isCurrent 
                  ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/20" 
                  : plan.popular 
                    ? "bg-[#1A1A19] text-white hover:bg-black hover:shadow-2xl hover:shadow-black/20" 
                    : "bg-[#F5F5F0] text-[#1A1A19] hover:bg-[#E6E6E6] hover:scale-[1.02]"
              )}
            >
              {isCurrent ? (
                <> <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> {t('subscription.active_protected')} </>
              ) : loading ? (
                <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
              ) : (
                <> <CreditCard className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> {t('subscription.upgrade_to', { name: plan.name })} </>
              )}
            </button>
            
            <div className="absolute bottom-0 right-0 w-32 h-32 bg-[#F5F5F0] rounded-full -mr-16 -mb-16 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity" />
          </motion.div>
          );
        })}
      </div>

      <div className="bg-[#1A1A19] rounded-[32px] sm:rounded-[48px] lg:rounded-[60px] p-8 sm:p-12 lg:p-16 text-center text-white relative overflow-hidden shadow-2xl shadow-black/30">
        <div className="relative z-10 space-y-6 sm:space-y-8">
          <div className="w-12 h-12 sm:w-16 sm:h-16 bg-white/5 rounded-2xl sm:rounded-3xl flex items-center justify-center mx-auto mb-2 border border-white/10 backdrop-blur-xl">
             <Headphones className="w-6 h-6 sm:w-8 sm:h-8 text-amber-300 animate-pulse" />
          </div>
          <h3 className="text-2xl sm:text-3xl font-serif font-bold tracking-tight">{t('subscription.custom_deployment.title')}</h3>
          <p className="text-[#8E9299] text-sm sm:text-lg max-w-2xl mx-auto leading-relaxed">
            {t('subscription.custom_deployment.description')}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6 pt-2">
            <button 
              onClick={handleCallSupport}
              className="w-full sm:w-auto bg-white text-[#1A1A19] px-8 sm:px-10 py-4 sm:py-5 rounded-2xl sm:rounded-3xl font-black uppercase tracking-[0.15em] text-[11px] sm:text-xs hover:bg-amber-50 hover:scale-105 transition-all shadow-xl shadow-black/20 flex items-center justify-center gap-3 cursor-pointer"
            >
              {phoneCopied ? (
                <span className="flex items-center gap-2 text-emerald-600 animate-in zoom-in duration-300">
                  <BadgeCheck className="w-4 h-4" />
                  +229 01 69 45 76 21 copié !
                </span>
              ) : (
                <>
                  <PhoneCall className="w-4 h-4 text-emerald-600 animate-bounce" />
                  Appeler : +229 01 69 45 76 21
                </>
              )}
            </button>
            <p className="text-[9px] sm:text-xs text-[#8E9299] font-bold uppercase tracking-widest opacity-80">
              {phoneCopied ? "Appel en cours..." : "Ligne directe : +229 01 69 45 76 21 (7j/7)"}
            </p>
          </div>
        </div>
        
        {/* Background decorative elements */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#5A5A40]/10 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-[120px] translate-y-1/2 -translate-x-1/2" />
      </div>
    </div>
  );
}
