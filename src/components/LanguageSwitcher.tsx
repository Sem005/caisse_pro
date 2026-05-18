import React from 'react';
import { useTranslation } from 'react-i18next';
import { Languages, ChevronDown } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

export default function LanguageSwitcher({ className, align = 'right' }: { className?: string, align?: 'left' | 'right' }) {
  const { i18n } = useTranslation();
  const [isOpen, setIsOpen] = React.useState(false);

  const languages = [
    { code: 'fr', label: 'Français', flag: '🇫🇷' },
    { code: 'en', label: 'English', flag: '🇬🇧' }
  ];

  const currentLanguage = languages.find(l => l.code === i18n.language) || languages[0];

  const toggleLanguage = (code: string) => {
    i18n.changeLanguage(code);
    setIsOpen(false);
  };

  return (
    <div className={cn("relative", className)}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F5F5F0] border border-[#E6E6E6] hover:bg-white transition-all text-[#5A5A40] group shadow-sm"
      >
        <Languages className="w-4 h-4 text-[#8E9299] group-hover:text-[#5A5A40]" />
        <span className="text-[10px] font-black uppercase tracking-widest">{currentLanguage.code}</span>
        <ChevronDown className={cn("w-3 h-3 text-[#8E9299] transition-transform", isOpen && "rotate-180")} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 z-40"
            />
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              className={cn(
                "absolute top-full mt-2 w-32 bg-white rounded-2xl border border-[#E6E6E6] shadow-xl p-1.5 z-50 overflow-hidden",
                align === 'right' ? "right-0" : "left-0"
              )}
            >
              {languages.map((lang) => (
                <button
                  key={lang.code}
                  onClick={() => toggleLanguage(lang.code)}
                  className={cn(
                    "w-full flex items-center justify-between px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                    i18n.language === lang.code
                      ? "bg-[#5A5A40] text-white"
                      : "text-[#8E9299] hover:bg-[#F5F5F0] hover:text-[#5A5A40]"
                  )}
                >
                  <span>{lang.label}</span>
                  <span>{lang.flag}</span>
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
