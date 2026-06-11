import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, Download, Loader2 } from 'lucide-react';
import AdPlaceholder from './AdPlaceholder';

export default function InterstitialModal({ isOpen, onClose, onComplete, fileName }) {
  const [counter, setCounter] = useState(3);
  const [isFinished, setIsFinished] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setCounter(3);
      setIsFinished(false);
      return;
    }

    setCounter(3);
    setIsFinished(false);

    const timer = setInterval(() => {
      setCounter((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setIsFinished(true);
          onComplete(); // Fire actual browser download
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, onComplete]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md transition-opacity duration-300">
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <div className="flex items-center space-x-2 text-emerald-400">
            <ShieldCheck className="w-5 h-5" />
            <span className="text-sm font-semibold text-slate-200">Secure Download Server</span>
          </div>
          {isFinished && (
            <button 
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-6 flex flex-col items-center text-center">
          {/* Countdown & Status */}
          <div className="mb-6 w-full">
            {!isFinished ? (
              <div className="flex flex-col items-center">
                <div className="relative flex items-center justify-center w-16 h-16 rounded-full border-4 border-violet-500/20 border-t-violet-500 animate-spin mb-4">
                  <span className="absolute text-lg font-bold text-slate-100 animate-none">
                    {counter}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-100">Preparing Your File...</h3>
                <p className="text-sm text-slate-400 mt-1 max-w-xs mx-auto">
                  Your conversion is ready. Security check in progress.
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mb-4 text-emerald-400 animate-bounce">
                  <Download className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold text-slate-100">Download Started!</h3>
                <p className="text-sm text-emerald-400 mt-1">
                  Thank you for waiting. Your file is downloading.
                </p>
              </div>
            )}
          </div>

          {/* Ad Section */}
          <div className="w-full flex justify-center py-4 border-y border-slate-800/60 bg-slate-950/40 rounded-xl mb-6">
            <AdPlaceholder type="rectangle" />
          </div>

          <div className="text-[11px] text-slate-500 max-w-sm mb-4">
            File: <span className="text-slate-300 font-mono break-all">{fileName}</span>
          </div>

          {/* Footer Action */}
          <div className="w-full">
            {isFinished ? (
              <button
                onClick={onClose}
                className="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold py-3 px-4 rounded-xl transition-all duration-200 cursor-pointer shadow-md"
              >
                Close & Return
              </button>
            ) : (
              <button
                disabled
                className="w-full bg-slate-800/50 text-slate-500 font-semibold py-3 px-4 rounded-xl cursor-not-allowed flex items-center justify-center space-x-2"
              >
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Waiting for Ad ({counter}s)...</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
