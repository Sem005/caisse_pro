import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { X, RefreshCw, Camera, AlertCircle, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface BarcodeScannerProps {
  onScan: (decodedText: string) => void;
  onClose: () => void;
  isOpen: boolean;
}

export default function BarcodeScanner({ onScan, onClose, isOpen }: BarcodeScannerProps) {
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [isInitializing, setIsInitializing] = useState(true);
  const [scanError, setScanError] = useState<string | null>(null);
  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    let scannerInstance: Html5Qrcode | null = null;
    setIsInitializing(true);
    setScanError(null);

    // Dynamic clean start of camera with stateful tracking
    const timer = setTimeout(() => {
      if (!isMounted) return;

      try {
        const container = document.getElementById("barcode-scanner-container");
        if (!container) return;

        const scanner = new Html5Qrcode("barcode-scanner-container");
        scannerInstance = scanner;
        html5QrCodeRef.current = scanner;

        const config = {
          fps: 10,
          qrbox: { width: 220, height: 220 },
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E
          ]
        };

        scanner.start(
          { facingMode: facingMode },
          config,
          (decodedText) => {
            if (isMounted) {
              onScan(decodedText);
            }
          },
          () => {
            // Unused failure callback, kept silent
          }
        ).then(() => {
          if (isMounted) {
            setIsInitializing(false);
          }
        }).catch(err => {
          console.error("Failed to start Html5Qrcode:", err);
          if (isMounted) {
            setScanError("Impossible de démarrer la caméra. Veuillez autoriser l'accès ou basculer sur l'autre caméra.");
            setIsInitializing(false);
          }
        });

      } catch (err) {
        console.error("Error creating Html5Qrcode:", err);
        if (isMounted) {
          setScanError("Erreur lors de l'accès à la caméra.");
          setIsInitializing(false);
        }
      }
    }, 350);

    return () => {
      isMounted = false;
      clearTimeout(timer);
      if (scannerInstance) {
        try {
          if (scannerInstance.isScanning) {
            scannerInstance.stop().catch(err => {
              console.warn("Cleanup stop warning:", err);
            });
          }
        } catch (e) {
          scannerInstance.stop().catch(() => {});
        }
      }
      html5QrCodeRef.current = null;
    };
  }, [isOpen, facingMode, onScan]);

  const toggleCamera = () => {
    setFacingMode(prev => prev === 'environment' ? 'user' : 'environment');
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence mode="wait">
      {isOpen && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="bg-white rounded-[40px] w-full max-w-lg overflow-hidden shadow-2xl relative z-[10001] border border-[#E6E6E6]"
          >
            {/* Header */}
            <div className="p-6 flex justify-between items-center border-b border-[#F5F5F0] bg-[#FDFDFB]">
              <div className="flex items-center gap-2">
                <Camera className="w-5 h-5 text-[#5A5A40]" />
                <h3 className="text-xl font-serif font-medium text-[#1A1A19]">
                  <span>Scanner un code-barres</span>
                </h3>
              </div>
              <button 
                type="button"
                onClick={onClose}
                className="p-2 hover:bg-[#F5F5F0] rounded-xl transition-all"
                title="Fermer le scanner"
              >
                <X className="w-6 h-6 text-[#8E9299]" />
              </button>
            </div>
            
            {/* Camera View Window */}
            <div className="p-4 bg-black relative min-h-[320px] flex items-center justify-center overflow-hidden">
              <div id="barcode-scanner-container" className="w-full rounded-2xl overflow-hidden [&_video]:w-full [&_video]:h-full [&_video]:object-cover [&_video]:rounded-2xl"></div>
              
              {/* Overlay states */}
              <AnimatePresence>
                {isInitializing && (
                  <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center gap-3 text-white">
                    <Loader2 className="w-8 h-8 animate-spin text-[#A2A280]" />
                    <p className="text-xs font-mono tracking-widest text-[#8E9299]">DÉMARRAGE FLUX CAMÉRA...</p>
                  </div>
                )}
                
                {scanError && !isInitializing && (
                  <div className="absolute inset-0 bg-black/95 flex flex-col items-center justify-center p-6 text-center text-white">
                    <AlertCircle className="w-12 h-12 text-rose-500 mb-3" />
                    <p className="text-sm font-medium mb-4 max-w-xs">{scanError}</p>
                    <button
                      type="button"
                      onClick={toggleCamera}
                      className="px-4 py-2 bg-white/10 hover:bg-white/20 active:scale-95 transition-all text-sm rounded-xl font-black uppercase tracking-wider inline-flex items-center gap-2"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span>Essayer l'autre caméra</span>
                    </button>
                  </div>
                )}
              </AnimatePresence>
              
              {/* Laser Line Overlay effect when camera has successfully mounted */}
              {!isInitializing && !scanError && (
                <div className="absolute left-10 right-10 top-1/2 h-[2px] bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)] pointer-events-none animate-pulse"></div>
              )}
            </div>
            
            {/* Bottom Actions Zone */}
            <div className="p-6 bg-[#FDFDFB] border-t border-[#F5F5F0] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-center sm:text-left">
                <p className="text-xs text-[#8E9299] font-medium uppercase tracking-widest mb-1">
                  <span>Aide au centrage</span>
                </p>
                <p className="text-[11px] text-[#A2A280] font-sans">
                  Mode actif : <strong className="font-bold">{facingMode === 'environment' ? 'Caméra Arrière (Idéal)' : 'Caméra Avant / Selfie'}</strong>
                </p>
              </div>

              {/* Dynamic Camera Flip Option */}
              <button
                type="button"
                onClick={toggleCamera}
                disabled={isInitializing}
                className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-[#5A5A40] text-white hover:bg-[#5A5A40]/90 disabled:opacity-50 transition-all font-bold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 shrink-0 active:scale-95"
                title="Basculer entre la caméra avant et arrière"
              >
                <RefreshCw className={`w-4 h-4 ${isInitializing ? 'animate-spin' : ''}`} />
                <span>Basculer Caméra</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
