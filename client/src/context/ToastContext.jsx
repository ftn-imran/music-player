import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext();

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timerId) => clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const removeToast = useCallback((id) => {
    const autoKey = `auto:${id}`;
    if (timersRef.current.has(autoKey)) {
      clearTimeout(timersRef.current.get(autoKey));
      timersRef.current.delete(autoKey);
    }

    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, leaving: true } : t))
    );

    const exitKey = `exit:${id}`;
    if (!timersRef.current.has(exitKey)) {
      const exitTimer = setTimeout(() => {
        timersRef.current.delete(exitKey);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 250);
      timersRef.current.set(exitKey, exitTimer);
    }
  }, []);

  const showToast = useCallback(
    (message, type = 'success', duration = 4000) => {
      if (!message) return;
      const id = `${Date.now()}-${Math.random()}`;
      setToasts((prev) => [...prev, { id, message, type, leaving: false }]);
      const autoTimer = setTimeout(() => removeToast(id), duration);
      timersRef.current.set(`auto:${id}`, autoTimer);
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed top-5 right-5 z-[10050] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none">
            {toasts.map((toast) => {
              const isError = toast.type === 'error';
              const isInfo = toast.type === 'info';

              return (
                <div
                  key={toast.id}
                  className={`pointer-events-auto flex items-start gap-3 px-4 py-3.5 rounded-2xl border backdrop-blur-xl shadow-2xl transition-[opacity,transform] duration-300 ${
                    toast.leaving
                      ? 'opacity-0 translate-x-6 scale-95'
                      : 'opacity-100 translate-x-0 scale-100'
                  } ${
                    isError
                      ? 'bg-[#081b29]/95 border-[#f9f871] text-[#f9f871]'
                      : isInfo
                      ? 'bg-[#004558]/95 border-[#8bd377]/70 text-white'
                      : 'bg-[#004558]/95 border-[#24a67f] text-white'
                  }`}
                >
                  <div className="mt-0.5 flex-shrink-0">
                    {isError ? (
                      <AlertCircle className="w-5 h-5 text-[#f9f871]" />
                    ) : isInfo ? (
                      <Info className="w-5 h-5 text-[#8bd377]" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5 text-[#8bd377]" />
                    )}
                  </div>
                  <p className="text-xs sm:text-sm font-medium leading-snug flex-1">
                    {toast.message}
                  </p>
                  <button
                    onClick={() => removeToast(toast.id)}
                    className="p-1 rounded-lg text-white/70 hover:text-white hover:bg-[#007577]/50 transition flex-shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>,
          document.body
        )}
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);