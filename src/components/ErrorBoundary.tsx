import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children?: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      
      return (
        <div className="min-h-screen bg-[#F5F5F0] flex items-center justify-center p-6">
          <div className="bg-white rounded-[32px] p-8 sm:p-12 max-w-md w-full shadow-2xl border border-[#E6E6E6] text-center">
            <div className="w-20 h-20 bg-red-50 rounded-[32px] flex items-center justify-center mx-auto mb-8">
              <AlertTriangle className="w-10 h-10 text-red-500" />
            </div>
            <h2 className="text-2xl font-serif font-bold text-[#1A1A19] mb-4">Oups ! Une erreur est survenue</h2>
            <p className="text-[#8E9299] text-sm mb-8 leading-relaxed">
              L'application a rencontré un problème inattendu. Ne vous inquiétez pas, vos données sont en sécurité.
            </p>
            
            {this.state.error && (
              <div className="mb-8 p-4 bg-[#F5F5F0] rounded-2xl text-left overflow-hidden">
                <p className="text-[10px] font-mono font-bold text-[#5A5A40] uppercase tracking-widest mb-1">Détails de l'erreur</p>
                <p className="text-[10px] font-mono text-[#8E9299] break-all line-clamp-3 italic">
                  {this.state.error.message}
                </p>
              </div>
            )}

            <button
              onClick={this.handleReset}
              className="w-full bg-[#1A1A19] text-white py-4 rounded-2xl font-bold uppercase tracking-widest text-[10px] flex items-center justify-center gap-2 hover:bg-black transition-all shadow-xl shadow-black/10 active:scale-95"
            >
              <RotateCcw className="w-4 h-4" />
              Réactualiser l'application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
