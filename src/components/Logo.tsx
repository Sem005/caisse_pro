import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { cn } from '../lib/utils';

interface LogoProps {
  className?: string;
  iconOnly?: boolean;
}

export default function Logo({ className, iconOnly = false }: LogoProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="relative flex items-center justify-center">
        {/* Background shape */}
        <div className="w-10 h-10 bg-[#5A5A40] rounded-[16px] transform rotate-3" />
        <div className="w-10 h-10 bg-[#1A1A19] rounded-[16px] absolute -top-1 -left-1 flex items-center justify-center shadow-lg transition-transform hover:scale-105 active:scale-95 cursor-pointer">
          <ShoppingBag className="w-5 h-5 text-white" strokeWidth={2.5} />
        </div>
        {/* Accent dot */}
        <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-white" />
      </div>
      
      {!iconOnly && (
        <div className="flex flex-col">
          <span className="text-xl font-serif font-bold text-[#1A1A19] leading-none tracking-tight">
            Caisse<span className="text-[#5A5A40]">Pro</span>
          </span>
          <span className="text-[8px] font-bold uppercase tracking-[0.2em] text-[#8E9299] mt-0.5">
            Smart POS Solution
          </span>
        </div>
      )}
    </div>
  );
}
