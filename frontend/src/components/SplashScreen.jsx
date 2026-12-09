import React, { useEffect, useState } from 'react';

/**
 * Full-screen Blinkit-style launch splash screen shown on initial storefront launch.
 */
export default function SplashScreen({ onDone }) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFading(true), 1500);
    const doneTimer = setTimeout(() => onDone?.(), 1950);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [onDone]);

  const dismissNow = () => {
    setFading(true);
    setTimeout(() => onDone?.(), 250);
  };

  return (
    <div
      onClick={dismissNow}
      role="status"
      aria-label="Kirana 2.0 loading"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-kirana-900 via-kirana-800 to-kirana-700 text-white px-6 select-none cursor-pointer transition-opacity duration-400 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="relative flex flex-col items-center text-center max-w-sm">
        <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-white p-3 shadow-2xl ring-4 ring-saffron-500/40 flex items-center justify-center mb-6 animate-bounce [animation-duration:2s]">
          <img
            src="/kirana-logo.webp"
            alt="Kirana 2.0 Logo"
            className="w-full h-full object-contain"
          />
        </div>

        <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-white">
          Kirana <span className="text-saffron-500">2.0</span>
        </h1>
        <p className="mt-2 text-sm sm:text-base font-semibold text-green-100">
          Apna Kirana, Apno Ka Bharosa!
        </p>

        <div className="mt-6 inline-flex items-center gap-2 bg-white/15 backdrop-blur-sm px-4 py-1.5 rounded-full text-xs font-medium text-green-50">
          <span className="w-2 h-2 rounded-full bg-saffron-500 animate-ping" />
          <span>Fresh Groceries &amp; Govt PDS Ration</span>
        </div>
      </div>
    </div>
  );
}
