import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bot, Send, X, MessageSquare, Loader2, Sparkles, AlertTriangle, ChevronRight } from 'lucide-react';
import Markdown from 'react-markdown';
import { cn } from '../lib/utils';
import { useTranslation } from 'react-i18next';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export default function AnaAI() {
  const { t } = useTranslation();
  const { currentOrg } = useOrganization();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    { 
      role: 'assistant', 
      content: "Bonjour ! Je suis **ANA**, votre assistante intelligente. Comment puis-je vous aider aujourd'hui à gérer votre commerce ?" 
    }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Low stock monitoring states
  const [lowStockProducts, setLowStockProducts] = useState<any[]>([]);
  const [activeAlert, setActiveAlert] = useState<any | null>(null);
  const prevLowStockIds = useRef<Set<string>>(new Set());
  const isFirstLoad = useRef(true);

  // Subscribe to low-stock products real-time
  useEffect(() => {
    if (!currentOrg?.id) {
      setLowStockProducts([]);
      return;
    }

    const productsQ = query(
      collection(db, 'organizations', currentOrg.id, 'products'),
      where('active', '==', true)
    );

    const unsubscribe = onSnapshot(productsQ, (snap) => {
      const lowProducts: any[] = [];
      snap.forEach(doc => {
        const p = doc.data();
        const minStock = p.minStock || 5;
        const stock = p.stock || 0;
        if (stock <= minStock) {
          lowProducts.push({ id: doc.id, name: p.name, stock, minStock, buyPrice: p.buyPrice || 0, sellPrice: p.sellPrice || 0 });
        }
      });

      // Detect newly critical stock events to alert automatically
      if (isFirstLoad.current) {
        prevLowStockIds.current = new Set(lowProducts.map(p => p.id));
        isFirstLoad.current = false;
      } else {
        const newLowProduct = lowProducts.find(p => !prevLowStockIds.current.has(p.id));
        if (newLowProduct) {
          setActiveAlert(newLowProduct);
        }
        prevLowStockIds.current = new Set(lowProducts.map(p => p.id));
      }

      setLowStockProducts(lowProducts);
    }, (error) => {
      console.error("AnaAI low-stock listener error:", error);
    });

    return () => unsubscribe();
  }, [currentOrg?.id]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleConsultAnaForProduct = (product: any) => {
    setIsOpen(true);
    const alertMessage = `⚠️ **Alerte Stock Critique** : J'ai remarqué que le produit **${product.name}** a atteint un niveau de stock critique. Il ne reste plus que **${product.stock}** articles en stock.\n\nSouhaitez-vous que je vous aide à estimer les besoins de réapprovisionnement ou à rédiger un message de commande pour vos fournisseurs ?`;
    setMessages(prev => [
      ...prev,
      { role: 'assistant', content: alertMessage }
    ]);
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          message: userMessage,
          history: messages.map(m => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }]
          })),
          // Directly supply the live low stock products list to keep the assistant completely informed
          lowStockProducts: lowStockProducts.map(p => ({
            name: p.name,
            stock: p.stock,
            minStock: p.minStock || 5,
            buyPrice: p.buyPrice,
            sellPrice: p.sellPrice
          }))
        }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch');
      }

      setMessages(prev => [...prev, { role: 'assistant', content: data.text }]);
    } catch (error: any) {
      console.error('Chat error:', error);
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: `Désolé, j'ai rencontré un problème : ${error.message}.` 
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed bottom-24 sm:bottom-6 right-6 z-[60]">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="absolute bottom-20 right-0 w-[calc(100vw-3rem)] sm:w-[400px] h-[500px] bg-white rounded-[32px] shadow-2xl border border-[#E6E6E6] overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="bg-[#1A1A19] p-6 flex justify-between items-center relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-[#5A5A40]/30 to-transparent" />
              <div className="flex items-center gap-3 relative z-10">
                <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center backdrop-blur-sm">
                  <Bot className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-white font-bold uppercase tracking-[0.2em] text-[10px]">ANA</h3>
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
                    <p className="text-white/60 text-[9px] font-bold uppercase tracking-wider">Disponible pour vous aider</p>
                  </div>
                </div>
              </div>
              <button 
                onClick={() => setIsOpen(false)}
                className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-all relative z-10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#FDFDFB]">
              {messages.map((msg, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: msg.role === 'user' ? 20 : -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className={cn(
                    "flex flex-col max-w-[85%]",
                    msg.role === 'user' ? "ml-auto items-end" : "mr-auto items-start"
                  )}
                >
                  <div className={cn(
                    "p-4 rounded-2xl text-sm leading-relaxed",
                    msg.role === 'user' 
                      ? "bg-[#1A1A19] text-white rounded-tr-none" 
                      : "bg-[#F5F5F0] text-[#1A1A19] rounded-tl-none border border-[#E6E6E6]"
                  )}>
                    <div className="markdown-body">
                      <Markdown>{msg.content}</Markdown>
                    </div>
                  </div>
                  <span className="text-[9px] text-[#8E9299] font-bold uppercase tracking-widest mt-1 opacity-50">
                    {msg.role === 'assistant' ? 'ANA' : 'Vous'}
                  </span>
                </motion.div>
              ))}
              {isLoading && (
                <div className="flex flex-col items-start max-w-[85%] mr-auto">
                  <div className="p-4 rounded-2xl bg-[#F5F5F0] text-[#1A1A19] rounded-tl-none border border-[#E6E6E6]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#5A5A40]" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-4 bg-white border-t border-[#E6E6E6]">
              <div className="relative group">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="Comment puis-je vous aider ?"
                  className="w-full bg-[#F5F5F0] border-none rounded-2xl py-4 pl-6 pr-14 text-sm focus:ring-2 focus:ring-[#1A1A19]/5 transition-all outline-none"
                />
                <button
                  onClick={handleSend}
                  disabled={!input.trim() || isLoading}
                  className={cn(
                    "absolute right-2 top-2 w-10 h-10 rounded-xl flex items-center justify-center transition-all",
                    input.trim() && !isLoading ? "bg-[#1A1A19] text-white shadow-lg" : "bg-[#E6E6E6] text-[#8E9299]"
                  )}
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
              <p className="text-center text-[8px] text-[#8E9299] font-bold uppercase tracking-[0.2em] mt-3">
                Expérience gérée par l'IA Caisse Pro
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Real-time critical stock popup alert slide-in */}
      <AnimatePresence>
        {activeAlert && !isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 15 }}
            className="absolute bottom-20 right-0 w-[280px] bg-amber-50 border border-amber-200 rounded-3xl p-4 shadow-2xl z-50 flex flex-col gap-3"
          >
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500 flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/20">
                <AlertTriangle className="w-4 h-4 text-white animate-bounce" />
              </div>
              <div className="flex-1">
                <h4 className="text-[10px] font-black uppercase tracking-wider text-amber-800">Stock Critique</h4>
                <p className="text-xs text-stone-700 font-medium mt-0.5 leading-relaxed">
                  Le stock de <strong>{activeAlert.name}</strong> est faible (<strong>{activeAlert.stock}</strong> restants).
                </p>
              </div>
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveAlert(null);
                }}
                className="text-stone-400 hover:text-stone-600 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              onClick={() => {
                handleConsultAnaForProduct(activeAlert);
                setActiveAlert(null);
              }}
              className="w-full py-2 bg-[#1A1A19] hover:bg-black text-white text-[9px] font-black uppercase tracking-[0.15em] rounded-xl transition-all flex items-center justify-center gap-1 shadow-md"
            >
              <span>Consulter ANA</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toggle Button */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "w-14 h-14 rounded-[20px] shadow-2xl flex items-center justify-center transition-all duration-500 group relative",
          isOpen ? "bg-[#1A1A19] text-white rotate-90" : "bg-white text-[#1A1A19] border border-[#E6E6E6]"
        )}
      >
        <div className="absolute inset-0 bg-[#5A5A40] opacity-0 group-hover:opacity-10 rounded-[20px] transition-opacity" />
        {isOpen ? <X className="w-6 h-6" /> : <MessageSquare className="w-6 h-6" />}
        {!isOpen && (
          lowStockProducts.length > 0 ? (
            <div className="absolute -top-1 -right-1 bg-amber-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full border border-white flex items-center justify-center gap-0.5 animate-pulse shadow-sm">
              <span>{lowStockProducts.length}</span>
            </div>
          ) : (
            <div className="absolute top-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full animate-pulse shadow-sm" />
          )
        )}
      </motion.button>
    </div>
  );
}

