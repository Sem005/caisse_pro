import React from 'react';
import { useAuth } from '../hooks/useAuth';
import { LogIn, ShoppingCart, ShieldCheck, Globe } from 'lucide-react';
import { motion } from 'motion/react';

export default function Login() {
  const { signIn } = useAuth();

  return (
    <div className="min-h-screen bg-[#F5F5F0] flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-[#5A5A40]/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-[#F27D26]/5 rounded-full translate-y-1/2 -translate-x-1/2 blur-3xl" />

      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full bg-white rounded-[48px] p-12 shadow-2xl border border-[#E6E6E6] relative z-10"
      >
        <div className="flex flex-col items-center text-center mb-12">
          <div className="w-20 h-20 bg-[#1A1A19] rounded-[24px] flex items-center justify-center mb-6 shadow-lg rotate-3">
            <ShoppingCart className="text-white w-10 h-10" />
          </div>
          <h1 className="text-4xl font-serif font-bold text-[#1A1A19] tracking-tight">Caisse Pro</h1>
          <p className="text-[#8E9299] mt-3 font-medium px-4">
            La gestion simplifiée pour les commerces d'Afrique de l'Ouest
          </p>
        </div>

        <div className="space-y-4">
          <button
            onClick={signIn}
            className="w-full bg-[#1A1A19] hover:bg-black text-white py-5 rounded-[24px] flex items-center justify-center gap-4 transition-all transform hover:-translate-y-1 active:scale-95 group shadow-xl"
          >
            <div className="bg-white p-1 rounded-full group-hover:rotate-12 transition-transform">
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="#EA4335" d="M12 5.04c1.94 0 3.68.67 5.05 1.98l3.77-3.77C18.54 1.15 15.48 0 12 0 7.31 0 3.25 2.7 1.21 6.64l4.37 3.39c1.03-3.08 3.91-5.33 7.42-5.33z"/>
                <path fill="#4285F4" d="M23.49 12.27c0-.86-.08-1.7-.22-2.52H12v4.77h6.47c-.28 1.48-1.12 2.74-2.38 3.58l3.7 2.87c2.16-1.99 3.42-4.93 3.42-8.7z"/>
                <path fill="#FBBC05" d="M5.58 14.75c-.26-.78-.41-1.6-.41-2.48s.15-1.7.41-2.48L1.21 6.64C.44 8.21 0 9.97 0 12s.44 3.79 1.21 5.36l4.37-3.39z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.7-2.87c-1.03.68-2.35 1.08-3.93 1.08-3.04 0-5.63-2.05-6.55-4.81l-4.37 3.39C3.25 21.3 7.31 24 12 24z"/>
              </svg>
            </div>
            <span className="font-bold uppercase tracking-widest text-xs">Continuer avec Google</span>
          </button>
        </div>

        <div className="mt-12 grid grid-cols-2 gap-4">
          <div className="flex flex-col items-center gap-2 p-4 bg-[#F5F5F0]/50 rounded-3xl">
            <ShieldCheck className="w-6 h-6 text-[#5A5A40]" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E9299]">Sécurisé</span>
          </div>
          <div className="flex flex-col items-center gap-2 p-4 bg-[#F5F5F0]/50 rounded-3xl">
            <Globe className="w-6 h-6 text-[#5A5A40]" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E9299]">Local</span>
          </div>
        </div>
      </motion.div>

      <footer className="absolute bottom-8 text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8E9299]">
          Caisse Pro © 2026 • Fait pour l'Afrique de l'Ouest
        </p>
      </footer>
    </div>
  );
}
