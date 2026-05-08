import React, { useEffect, useRef } from 'react';
import { Html5QrcodeScanner, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface BarcodeScannerProps {
  onScan: (decodedText: string) => void;
  onClose: () => void;
  isOpen: boolean;
}

export default function BarcodeScanner({ onScan, onClose, isOpen }: BarcodeScannerProps) {
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);

  useEffect(() => {
    if (isOpen) {
      // Small delay to ensure the container is rendered
      const timer = setTimeout(() => {
        scannerRef.current = new Html5QrcodeScanner(
          "barcode-scanner-container",
          { 
            fps: 10, 
            qrbox: { width: 250, height: 250 },
            formatsToSupport: [
              Html5QrcodeSupportedFormats.EAN_13,
              Html5QrcodeSupportedFormats.EAN_8,
              Html5QrcodeSupportedFormats.CODE_128,
              Html5QrcodeSupportedFormats.UPC_A,
              Html5QrcodeSupportedFormats.UPC_E
            ]
          },
          /* verbose= */ false
        );

        scannerRef.current.render(
          (decodedText) => {
            onScan(decodedText);
            // Optionally close after scan, but usually better to let the parent decide or have a slight delay
            // We'll let the parent handle it via onScan
          },
          (errorMessage) => {
            // console.warn(errorMessage);
          }
        );
      }, 300);

      return () => {
        clearTimeout(timer);
        if (scannerRef.current) {
          scannerRef.current.clear().catch(error => {
            console.error("Failed to clear scanner:", error);
          });
        }
      };
    }
  }, [isOpen, onScan]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="bg-white rounded-[40px] w-full max-w-lg overflow-hidden shadow-2xl relative"
          >
            <div className="p-6 flex justify-between items-center border-b border-[#F5F5F0]">
              <h3 className="text-xl font-serif font-medium text-[#1A1A19]">Scanner un code-barres</h3>
              <button 
                onClick={onClose}
                className="p-2 hover:bg-[#F5F5F0] rounded-xl transition-all"
              >
                <X className="w-6 h-6 text-[#8E9299]" />
              </button>
            </div>
            
            <div className="p-4 bg-black min-h-[300px]">
              <div id="barcode-scanner-container" className="w-full"></div>
            </div>
            
            <div className="p-6 bg-[#F5F5F0]/50 text-center">
              <p className="text-xs text-[#8E9299] font-medium uppercase tracking-widest">
                Placez le code-barres au centre de l'aperçu
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
