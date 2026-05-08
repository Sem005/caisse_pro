import React, { useState, useEffect } from 'react';
import { useOrganization } from '../hooks/useOrganization';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatCurrency, cn } from '../lib/utils';
import { Check, Zap, Crown, Loader2, CreditCard } from 'lucide-react';
import { motion } from 'motion/react';

// Kkiapay global typing
declare global {
  interface Window {
    openKkiapayWidget: (config: any) => void;
    addKkiapayListener: (event: string, callback: (payload: any) => void) => void;
    removeKkiapayListener: (event: string) => void;
  }
}


const PLANS = [
  {
    id: 'free',
    name: 'Gratuit',
    price: 0,
    icon: Zap,
    description: 'Pour débuter',
    features: [
      '1 utilisateur',
      'Jusqu\'à 50 produits',
      'Jusqu\'à 200 ventes / mois',
      'Rapport hebdomadaire',
      'Mode hors-ligne'
    ],
    color: 'text-[#8E9299]',
    bg: 'bg-white'
  },
  {
    id: 'standard',
    name: 'Standard',
    price: 5000,
    icon: Crown,
    description: 'Pour la croissance',
    features: [
      '2 utilisateurs (+1 caissier)',
      'Jusqu\'à 500 produits',
      'Jusqu\'à 2000 ventes / mois',
      'Rapport quotidien WhatsApp',
      'Gestion des crédits',
      'Mode hors-ligne'
    ],
    color: 'text-amber-600',
    bg: 'bg-amber-50',
    popular: true
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 12000,
    icon: Crown,
    description: 'Expérience complète',
    features: [
      'Utilisateurs illimités',
      'Produits illimités',
      'Ventes illimitées',
      'Rapports SMS + WhatsApp',
      'Export PDF / Excel',
      'Support prioritaire'
    ],
    color: 'text-[#5A5A40]',
    bg: 'bg-[#F5F5F0]'
  }
];

export default function Subscription() {
  const { currentOrg } = useOrganization();
  const [loading, setLoading] = useState(false);
  const publicKey = (import.meta as any).env.VITE_KKIAPAY_PUBLIC_KEY || "YOUR_KKIAPAY_PUBLIC_KEY";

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
    
    setLoading(true);
    
    // Safety timeout: reset loading if no response after 60s (widget closed or network issue)
    const timeout = setTimeout(() => {
      setLoading(false);
    }, 60000);

    try {
      window.openKkiapayWidget({
        amount: plan.price,
        position: 'center',
        callback: '',
        data: plan.id,
        key: publicKey,
        sandbox: true, // À passer en false pour la prod
        name: "Caisse Pro - " + plan.name,
        planId: plan.id
      });
    } catch (err) {
      console.error("Failed to open Kkiapay:", err);
      setLoading(false);
      clearTimeout(timeout);
    }
  };

  return (
    <div className="space-y-12">
      <div className="text-center max-w-2xl mx-auto">
        <h2 className="text-4xl font-serif font-bold mb-4">Choisissez votre Forfait</h2>
        <p className="text-[#8E9299] text-lg">Investissez dans la gestion de votre commerce avec nos plans flexibles adaptés au marché local.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-12">
        {PLANS.map((plan) => {
          const isCurrent = plan.id === (currentOrg?.plan?.toLowerCase() || 'free');
          return (
            <motion.div
              key={plan.id}
              whileHover={{ y: -10 }}
              className={cn(
                "relative bg-white p-8 rounded-[40px] border border-[#E6E6E6] shadow-sm flex flex-col h-full transition-all",
                plan.popular && "border-[#5A5A40] ring-4 ring-[#5A5A40]/10",
                isCurrent && "ring-2 ring-emerald-500"
              )}
            >
            {plan.popular && !isCurrent && (
              <span className="absolute -top-4 left-1/2 -translate-x-1/2 bg-[#5A5A40] text-white px-4 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest">
                Plus Populaire
              </span>
            )}

            {isCurrent && (
              <span className="absolute -top-4 left-1/2 -translate-x-1/2 bg-emerald-500 text-white px-4 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest flex items-center gap-1">
                <Check className="w-3 h-3" /> Abonnement Actuel
              </span>
            )}

            <div className="mb-8">
              <div className={cn("inline-flex p-3 rounded-2xl mb-4", plan.bg)}>
                <plan.icon className={cn("w-6 h-6", plan.color)} />
              </div>
              <h3 className="text-2xl font-serif font-bold text-[#1A1A19]">{plan.name}</h3>
              <p className="text-[#8E9299] text-sm mt-1">{plan.description}</p>
            </div>

            <div className="mb-8">
              <span className="text-4xl font-mono font-bold tracking-tighter">{formatCurrency(plan.price)}</span>
              <span className="text-[#8E9299] text-sm ml-2">/ mois</span>
            </div>

            <ul className="space-y-4 mb-10 flex-1">
              {plan.features.map((feature, i) => (
                <li key={i} className="flex items-start gap-3">
                  <div className="mt-1 bg-emerald-50 text-emerald-600 rounded-full p-0.5">
                    <Check className="w-3 h-3" />
                  </div>
                  <span className="text-sm text-[#1A1A19] font-medium">{feature}</span>
                </li>
              ))}
            </ul>

            <button
              disabled={loading || isCurrent}
              onClick={() => handleSubscribe(plan)}
              className={cn(
                "w-full py-4 rounded-2xl font-bold uppercase tracking-widest text-[10px] transition-all flex items-center justify-center gap-2",
                isCurrent 
                  ? "bg-emerald-500 text-white cursor-default" 
                  : plan.popular 
                    ? "bg-[#5A5A40] text-white hover:bg-[#4A4A30]" 
                    : "bg-[#F5F5F0] text-[#1A1A19] hover:bg-[#E6E6E6]"
              )}
            >
              {isCurrent ? 'Forfait Actuel' : loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Souscrire Maintenant'}
            </button>
          </motion.div>
          );
        })}
      </div>

      <div className="bg-[#1A1A19] rounded-[40px] p-12 text-center text-white relative overflow-hidden">
        <div className="relative z-10">
          <h3 className="text-2xl font-serif font-bold mb-4">Besoin d'un forfait sur mesure ?</h3>
          <p className="text-[#8E9299] max-w-xl mx-auto mb-8">
            Si vous gérez un réseau de plusieurs boutiques, contactez-nous pour une offre entreprise personnalisée avec déploiement sur place.
          </p>
          <button className="bg-white text-[#1A1A19] px-8 py-4 rounded-full font-bold uppercase tracking-widest text-xs hover:scale-105 transition-all">
            Parler avec un conseiller
          </button>
        </div>
        
        {/* Background decorative elements */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#5A5A40]/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-[#B8B8A0]/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2" />
      </div>
    </div>
  );
}
