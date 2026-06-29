import React, { useState, useEffect } from 'react';
import { Sparkles, Loader2, RefreshCw, Calendar, TrendingUp, Package, Lightbulb, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';

interface DashboardPredictionsProps {
  chartData: any[];
  lowStockProducts: any[];
  stats: {
    todayRevenue: number;
    todaySales: number;
    lowStock: number;
    activeCredits: number;
  };
  currency?: string;
  shopName?: string;
  orgId?: string;
}

export default function DashboardPredictions({
  chartData,
  lowStockProducts,
  stats,
  currency = 'F CFA',
  shopName = 'Ma Boutique',
  orgId,
}: DashboardPredictionsProps) {
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [loadingStep, setLoadingStep] = useState(0);
  const [activeTab, setActiveTab] = useState<'all' | 'forecast' | 'stock' | 'tips'>('all');

  const loadingSteps = [
    'Analyse de vos ventes récentes...',
    'Évaluation des produits en stock faible...',
    'Projection des tendances de chiffre d\'affaires...',
    'Génération des recommandations stratégiques...',
    'Rdaction de votre rapport d\'intelligence d\'affaires...'
  ];

  // Rotate loading steps while generating
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (loading) {
      interval = setInterval(() => {
        setLoadingStep((prev) => (prev + 1) % loadingSteps.length);
      }, 2500);
    } else {
      setLoadingStep(0);
    }
    return () => clearInterval(interval);
  }, [loading]);

  // Load saved analysis from localStorage
  useEffect(() => {
    if (orgId) {
      const cached = localStorage.getItem(`ana_dashboard_analysis_${orgId}`);
      const cachedTime = localStorage.getItem(`ana_dashboard_analysis_time_${orgId}`);
      if (cached) {
        setAnalysis(cached);
      }
      if (cachedTime) {
        setGeneratedAt(cachedTime);
      }
    }
  }, [orgId]);

  const generateAnalysis = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const response = await fetch('/api/predictive-analysis', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chartData,
          lowStockProducts,
          stats,
          currency,
          shopName,
        }),
      });

      if (!response.ok) {
        throw new Error('Impossible de générer l\'analyse prédictive.');
      }

      const data = await response.json();
      const timeString = new Date().toLocaleString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      setAnalysis(data.text);
      setGeneratedAt(timeString);

      if (orgId) {
        localStorage.setItem(`ana_dashboard_analysis_${orgId}`, data.text);
        localStorage.setItem(`ana_dashboard_analysis_time_${orgId}`, timeString);
      }
    } catch (error) {
      console.error('Prediction Generation Error:', error);
      alert('Une erreur est survenue lors de la génération de l\'analyse prédictive d\'ANA. Veuillez réessayer dans quelques instants.');
    } finally {
      setLoading(false);
    }
  };

  // Extract sections for tab views
  const getSectionContent = (sectionTitle: string) => {
    if (!analysis) return '';
    
    // We try to isolate text under header matches (e.g., "1. **📉 Prévisions des Ventes" or "📉 Prévisions")
    const lines = analysis.split('\n');
    let capturedLines: string[] = [];
    let startCapturing = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const isHeader = line.startsWith('###') || line.startsWith('##') || line.match(/^\d+\.\s+\*\*/);
      
      if (isHeader) {
        if (startCapturing) {
          // Hit the next header, stop capturing
          break;
        }
        if (line.toLowerCase().includes(sectionTitle.toLowerCase())) {
          startCapturing = true;
          capturedLines.push(line);
          continue;
        }
      }

      if (startCapturing) {
        capturedLines.push(line);
      }
    }

    if (capturedLines.length > 0) {
      return capturedLines.join('\n');
    }

    // Fallback if regex parsing is too rigid, return specific parts of analysis
    return analysis;
  };

  const getFilteredContent = () => {
    if (!analysis) return '';
    if (activeTab === 'all') return analysis;
    if (activeTab === 'forecast') return getSectionContent('prévision') || getSectionContent('tendance');
    if (activeTab === 'stock') return getSectionContent('stock') || getSectionContent('recommandation');
    if (activeTab === 'tips') return getSectionContent('opportunité') || getSectionContent('conseil');
    return analysis;
  };

  return (
    <div id="ana-dashboard-predictions" className="bg-white rounded-[32px] sm:rounded-[40px] border border-[#E6E6E6] shadow-sm relative overflow-hidden p-6 sm:p-10 transition-all">
      {/* Background gradients */}
      <div className="absolute top-0 right-0 w-80 h-80 bg-[#5A5A40]/5 rounded-full -mr-40 -mt-40 blur-3xl opacity-60 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-64 h-64 bg-[#F5F5F0] rounded-full -ml-32 -mb-32 blur-2xl opacity-40 pointer-events-none" />

      <div className="relative z-10 space-y-6 sm:space-y-8">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-[#5A5A40]/10 border border-[#5A5A40]/20 rounded-2xl flex items-center justify-center text-[#5A5A40] shrink-0 shadow-sm shadow-[#5A5A40]/5">
              <Sparkles className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h3 className="text-xl sm:text-2xl font-sans font-bold text-[#1A1A19]">
                Analyses Prédictives <span className="text-[#5A5A40]">ANA IA</span>
              </h3>
              <p className="text-[9px] sm:text-[10px] text-[#8E9299] font-bold uppercase tracking-widest mt-1 flex items-center gap-1">
                <span>Intelligence d'affaires en temps réel</span>
                {generatedAt && (
                  <span className="flex items-center gap-1 text-[#5A5A40] ml-2 font-black normal-case tracking-normal">
                    <Calendar className="w-3 h-3" />
                    Mis à jour le {generatedAt}
                  </span>
                )}
              </p>
            </div>
          </div>

          <button
            onClick={generateAnalysis}
            disabled={loading}
            className="w-full md:w-auto bg-[#5A5A40] text-white px-6 sm:px-8 py-3.5 sm:py-4 rounded-xl sm:rounded-2xl text-[9px] sm:text-[10px] font-black uppercase tracking-[0.18em] flex items-center justify-center gap-2.5 hover:bg-[#484833] disabled:opacity-50 disabled:hover:bg-[#5A5A40] transition-all shadow-xl shadow-[#5A5A40]/10 active:scale-95 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin text-white" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 text-amber-300" />
            )}
            <span>{analysis ? 'Recalculer l\'analyse' : 'Lancer l\'analyse prédictive'}</span>
          </button>
        </div>

        {/* Main Content State */}
        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div
              key="loading-state"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="py-16 flex flex-col items-center justify-center text-center bg-[#FDFDFB] border border-[#E6E6E6]/60 rounded-3xl"
            >
              <div className="relative mb-6">
                <div className="w-16 h-16 rounded-full border-4 border-[#5A5A40]/10 border-t-[#5A5A40] animate-spin" />
                <Sparkles className="w-6 h-6 text-amber-500 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-bounce" />
              </div>
              <h4 className="text-base font-bold text-[#1A1A19] animate-pulse">
                {loadingSteps[loadingStep]}
              </h4>
              <p className="text-xs text-[#8E9299] mt-2 font-medium max-w-sm px-4">
                ANA explore les tendances de vente passées et compare l'état de l'inventaire pour vous donner des conseils adaptés.
              </p>
            </motion.div>
          ) : !analysis ? (
            <motion.div
              key="empty-state"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-12 px-6 text-center border-2 border-dashed border-[#F0F0EB] bg-[#FDFDFB] rounded-[2rem] flex flex-col items-center justify-center"
            >
              <div className="w-14 h-14 bg-[#5A5A40]/5 rounded-2xl flex items-center justify-center mb-4 border border-[#5A5A40]/10">
                <Sparkles className="w-7 h-7 text-[#5A5A40]" />
              </div>
              <h4 className="text-base font-bold text-[#1A1A19]">Aucun rapport prédictif généré</h4>
              <p className="text-xs sm:text-sm text-[#8E9299] mt-1.5 max-w-md mx-auto leading-relaxed">
                Générez instantanément des analyses prédictives basées sur vos chiffres de ventes récents et l'état de vos stocks. Vous obtiendrez des prévisions stratégiques d'affaires et des recommandations d'approvisionnement personnalisées.
              </p>
              <button
                onClick={generateAnalysis}
                className="mt-6 inline-flex items-center gap-2.5 bg-[#1A1A19] text-white px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-black transition-all shadow-md active:scale-95"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Générer l'analyse maintenant</span>
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="analysis-report"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="space-y-6"
            >
              {/* Tabs selector */}
              <div className="flex flex-wrap gap-2 border-b border-[#F0F0EB] pb-3 shrink-0">
                <button
                  onClick={() => setActiveTab('all')}
                  className={`px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-2 border ${
                    activeTab === 'all'
                      ? 'bg-[#5A5A40] text-white border-[#5A5A40] shadow-sm'
                      : 'bg-[#FDFDFB] text-[#8E9299] border-[#E6E6E6] hover:text-[#1A1A19]'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Rapport Complet</span>
                </button>
                <button
                  onClick={() => setActiveTab('forecast')}
                  className={`px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-2 border ${
                    activeTab === 'forecast'
                      ? 'bg-[#5A5A40] text-white border-[#5A5A40] shadow-sm'
                      : 'bg-[#FDFDFB] text-[#8E9299] border-[#E6E6E6] hover:text-[#1A1A19]'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5 text-blue-500" />
                  <span>📉 Prévisions</span>
                </button>
                <button
                  onClick={() => setActiveTab('stock')}
                  className={`px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-2 border ${
                    activeTab === 'stock'
                      ? 'bg-[#5A5A40] text-white border-[#5A5A40] shadow-sm'
                      : 'bg-[#FDFDFB] text-[#8E9299] border-[#E6E6E6] hover:text-[#1A1A19]'
                  }`}
                >
                  <Package className="w-3.5 h-3.5 text-amber-500" />
                  <span>📦 Stocks</span>
                </button>
                <button
                  onClick={() => setActiveTab('tips')}
                  className={`px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-2 border ${
                    activeTab === 'tips'
                      ? 'bg-[#5A5A40] text-white border-[#5A5A40] shadow-sm'
                      : 'bg-[#FDFDFB] text-[#8E9299] border-[#E6E6E6] hover:text-[#1A1A19]'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5 text-emerald-500" />
                  <span>💡 Conseils</span>
                </button>
              </div>

              {/* Report display card */}
              <div className="bg-[#FDFDFB] border border-[#E6E6E6] rounded-3xl p-6 sm:p-8 hover:shadow-inner transition-shadow">
                <div className="prose prose-sm max-w-none prose-stone prose-headings:font-sans prose-headings:font-extrabold prose-p:text-[#4A4D52] prose-p:leading-relaxed text-xs sm:text-sm">
                  <div className="markdown-body">
                    <Markdown>{getFilteredContent()}</Markdown>
                  </div>
                </div>

                {/* Footnote of safety */}
                <div className="mt-8 pt-4 border-t border-[#F0F0EB] flex items-center gap-2 text-[10px] text-[#8E9299] font-bold uppercase tracking-widest">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span>Analysé localement et sécurisé via les modèles d'intelligence artificielle Gemini</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
