import React, { useState, useEffect, useRef } from 'react';
import { Bot, BotMessageSquare, Sparkles, X, Send, Loader2, RefreshCw, Minimize2, Maximize2, Trash2, HelpCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useOrganization } from '../hooks/useOrganization';
import { db } from '../lib/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import Markdown from 'react-markdown';

interface ChatMessage {
  role: 'user' | 'model';
  parts: { text: string }[];
}

export default function AnaAI() {
  const { currentOrg } = useOrganization();
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [lowStockProducts, setLowStockProducts] = useState<any[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load low stock products for context
  useEffect(() => {
    if (!currentOrg) return;

    const productsQ = query(
      collection(db, 'organizations', currentOrg.id, 'products'),
      where('active', '==', true)
    );

    const unsubscribe = onSnapshot(productsQ, (snap) => {
      const lowProducts: any[] = [];
      snap.forEach((doc) => {
        const p = doc.data();
        const minStock = p.minStock || 5;
        if ((p.stock || 0) <= minStock) {
          lowProducts.push({
            name: p.name,
            stock: p.stock || 0,
            minStock: minStock,
            buyPrice: p.buyPrice || 0,
            sellPrice: p.sellPrice || 0,
          });
        }
      });
      setLowStockProducts(lowProducts);
    }, (error) => {
      console.warn('Notice listening to products for ANA AI:', error?.message || error);
    });

    return () => unsubscribe();
  }, [currentOrg]);

  // Load chat history from localStorage
  useEffect(() => {
    if (currentOrg) {
      const savedHistory = localStorage.getItem(`ana_ai_history_${currentOrg.id}`);
      if (savedHistory) {
        try {
          setMessages(JSON.parse(savedHistory));
        } catch (e) {
          console.error('Error parsing saved chat history:', e);
        }
      } else {
        // Default greeting message
        setMessages([
          {
            role: 'model',
            parts: [
              {
                text: "Bonjour ! Je suis **ANA**, votre assistante intelligente pour **Caisse Pro**.\n\nJe peux vous aider à analyser vos stocks, rédiger des messages de commande pour vos fournisseurs, ou vous guider dans l'utilisation de l'application.\n\nQue puis-je faire pour vous aujourd'hui ?",
              },
            ],
          },
        ]);
      }
    }
  }, [currentOrg]);

  // Save chat history to localStorage
  useEffect(() => {
    if (currentOrg && messages.length > 0) {
      localStorage.setItem(`ana_ai_history_${currentOrg.id}`, JSON.stringify(messages));
    }
  }, [messages, currentOrg]);

  // Scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen && !isMinimized) {
      setTimeout(scrollToBottom, 100);
    }
  }, [messages, isOpen, isMinimized]);

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || input).trim();
    if (!text || loading) return;

    if (!textToSend) {
      setInput('');
    }

    const newMessages: ChatMessage[] = [
      ...messages,
      { role: 'user', parts: [{ text }] },
    ];

    setMessages(newMessages);
    setLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: text,
          history: messages, // Send history before appending the current message, or include it
          lowStockProducts: lowStockProducts,
        }),
      });

      if (!response.ok) {
        throw new Error('Erreur lors de la réponse du serveur');
      }

      const data = await response.json();
      setMessages([
        ...newMessages,
        { role: 'model', parts: [{ text: data.text }] },
      ]);
    } catch (error: any) {
      console.error('Ana AI Chat Error:', error);
      setMessages([
        ...newMessages,
        {
          role: 'model',
          parts: [
            {
              text: "Désolée, je rencontre un problème de connexion temporaire. Veuillez vérifier que votre connexion est stable ou réessayer dans quelques instants.",
            },
          ],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleClearHistory = () => {
    if (window.confirm('Voulez-vous vraiment effacer l\'historique de discussion avec ANA ?')) {
      const defaultGreeting: ChatMessage[] = [
        {
          role: 'model',
          parts: [
            {
              text: "Bonjour ! Je suis **ANA**, votre assistante intelligente pour **Caisse Pro**.\n\nJe peux vous aider à analyser vos stocks, rédiger des messages de commande pour vos fournisseurs, ou vous guider dans l'utilisation de l'application.\n\nQue puis-je faire pour vous aujourd'hui ?",
            },
          ],
        },
      ];
      setMessages(defaultGreeting);
      if (currentOrg) {
        localStorage.setItem(`ana_ai_history_${currentOrg.id}`, JSON.stringify(defaultGreeting));
      }
    }
  };

  const suggestedPrompts = [
    { label: '📦 Stocks bas ?', prompt: 'Quels sont mes produits en stock critique ou bas actuellement ?' },
    { label: '📧 Commande fournisseur', prompt: 'Rédige-moi un mail professionnel pour commander du stock des produits faibles auprès de mon fournisseur.' },
    { label: '💡 Guide d\'utilisation', prompt: 'Comment puis-je enregistrer une vente dans la Caisse ?' },
  ];

  if (!currentOrg) return null;

  return (
    <div id="ana-ai-widget" className="fixed bottom-20 lg:bottom-6 right-6 z-[9999] font-sans">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ 
              opacity: 1, 
              y: 0, 
              scale: 1,
              height: isMinimized ? '60px' : '580px',
              width: isMinimized ? '280px' : '380px'
            }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            transition={{ type: 'spring', damping: 25, stiffness: 220 }}
            className="bg-white rounded-3xl border border-[#E6E6E6] shadow-2xl overflow-hidden flex flex-col max-w-[calc(100vw-2rem)]"
          >
            {/* Header */}
            <div className="bg-[#5A5A40] text-white p-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center border border-white/20">
                  <Bot className="w-4.5 h-4.5 text-amber-300" />
                </div>
                <div>
                  <h3 className="font-bold text-sm tracking-wide">ANA — Assistante IA</h3>
                  <div className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-[10px] text-white/70 font-semibold tracking-wider uppercase">En ligne</span>
                  </div>
                </div>
              </div>
              
              <div className="flex items-center gap-1">
                {isMinimized ? (
                  <button 
                    onClick={() => setIsMinimized(false)}
                    className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                    title="Agrandir"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button 
                    onClick={() => setIsMinimized(true)}
                    className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                    title="Réduire"
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                  </button>
                )}
                
                <button 
                  onClick={handleClearHistory}
                  className="p-1.5 hover:bg-white/10 rounded-lg transition-colors text-white/80 hover:text-white"
                  title="Effacer l'historique"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>

                <button 
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 hover:bg-white/10 rounded-lg transition-colors ml-1"
                  title="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Chat Body (Hidden when minimized) */}
            {!isMinimized && (
              <>
                <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#FDFDFB] no-scrollbar">
                  {messages.map((msg, index) => {
                    const isUser = msg.role === 'user';
                    const text = msg.parts[0]?.text || '';
                    return (
                      <div 
                        key={index} 
                        className={`flex ${isUser ? 'justify-end' : 'justify-start'} animate-in fade-in duration-200`}
                      >
                        <div 
                          className={`max-w-[85%] rounded-2xl p-3.5 text-xs sm:text-sm shadow-sm leading-relaxed ${
                            isUser 
                              ? 'bg-[#5A5A40] text-white rounded-tr-none' 
                              : 'bg-[#F5F5F0] text-[#1A1A19] rounded-tl-none border border-[#E6E6E6]'
                          }`}
                        >
                          <div className="markdown-body">
                            <Markdown>{text}</Markdown>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  
                  {loading && (
                    <div className="flex justify-start">
                      <div className="bg-[#F5F5F0] text-[#8E9299] rounded-2xl rounded-tl-none p-4 border border-[#E6E6E6] flex items-center gap-2.5 text-xs shadow-sm">
                        <Loader2 className="w-4 h-4 text-[#5A5A40] animate-spin" />
                        <span>ANA réfléchit...</span>
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* suggested prompts */}
                {messages.length <= 2 && !loading && (
                  <div className="px-4 py-2 bg-[#FDFDFB] border-t border-dashed border-[#E6E6E6] flex flex-col gap-1.5 shrink-0">
                    <p className="text-[9px] font-bold text-[#8E9299] uppercase tracking-wider flex items-center gap-1">
                      <HelpCircle className="w-3 h-3 text-[#5A5A40]" />
                      <span>Suggestions de questions :</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {suggestedPrompts.map((p, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleSend(p.prompt)}
                          className="text-[10px] font-bold text-[#5A5A40] bg-[#5A5A40]/5 hover:bg-[#5A5A40]/10 border border-[#5A5A40]/10 rounded-xl px-2.5 py-1.5 transition-all text-left"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Input Area */}
                <form 
                  onSubmit={(e) => { e.preventDefault(); handleSend(); }}
                  className="p-3 bg-white border-t border-[#E6E6E6] flex items-center gap-2 shrink-0"
                >
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Posez votre question à ANA..."
                    disabled={loading}
                    className="flex-1 bg-[#F5F5F0] text-xs sm:text-sm text-[#1A1A19] font-medium border border-[#E6E6E6] rounded-xl px-4 py-3 focus:outline-none focus:ring-1 focus:ring-[#5A5A40] focus:bg-white disabled:opacity-50 transition-all placeholder:text-[#8E9299]"
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || loading}
                    className="p-3 bg-[#5A5A40] text-white rounded-xl hover:bg-[#484833] transition-all disabled:opacity-40 disabled:hover:bg-[#5A5A40] flex items-center justify-center shrink-0 shadow-md shadow-[#5A5A40]/10 active:scale-95"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Toggle Button */}
      <AnimatePresence>
        {(!isOpen || isMinimized) && (
          <motion.button
            layoutId="ana-ai-toggle"
            onClick={() => {
              setIsOpen(true);
              setIsMinimized(false);
            }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="flex items-center gap-2.5 px-4.5 py-3.5 bg-[#5A5A40] text-white rounded-full shadow-2xl hover:bg-[#484833] transition-all cursor-pointer z-[9999]"
          >
            <BotMessageSquare className="w-5 h-5 text-amber-300 shrink-0" />
            <span className="text-xs font-bold uppercase tracking-wider">ANA IA</span>
            {lowStockProducts.length > 0 && (
              <span className="w-5 h-5 bg-[#D14D45] text-white text-[9px] font-black rounded-full flex items-center justify-center border-2 border-[#5A5A40] animate-bounce shrink-0">
                {lowStockProducts.length}
              </span>
            )}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
