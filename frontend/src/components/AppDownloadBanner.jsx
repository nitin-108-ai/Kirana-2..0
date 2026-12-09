import React, { useEffect, useState } from 'react';
import {
  Download,
  Share2,
  CheckCircle2,
  Smartphone,
  Copy,
  X,
  MessageCircle,
} from 'lucide-react';
import {
  canPromptInstall,
  isAppInstalled,
  promptInstallApp,
  subscribePwaState,
} from '../utils/pwa';

export default function AppDownloadBanner() {
  const [installed, setInstalled] = useState(() => isAppInstalled());
  const [installReady, setInstallReady] = useState(() => canPromptInstall());
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    const update = () => {
      setInstalled(isAppInstalled());
      setInstallReady(canPromptInstall());
    };
    update();
    return subscribePwaState(update);
  }, []);

  const showTempStatus = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const handleDownloadClick = async () => {
    if (installed) {
      showTempStatus('Kirana 2.0 App is already installed on this device.');
      return;
    }
    if (installReady) {
      const res = await promptInstallApp();
      if (res.status === 'accepted') {
        showTempStatus('Installing Kirana 2.0 App...');
      }
      return;
    }
    setShowGuideModal(true);
  };

  const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const shareText =
    'Kirana 2.0 App download karein — Fresh Indian Groceries, Govt PDS Ration, Khata & GST Bills seedha apne mobile par!';

  const handleShareClick = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Kirana 2.0 – Apna Kirana, Apno Ka Bharosa!',
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showTempStatus('App link copied! Ab aap WhatsApp ya kahin bhi share kar sakte hain.');
    } catch {
      setShowGuideModal(true);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      showTempStatus('App link copied!');
    } catch {
      showTempStatus('Copy link manually from browser address bar.');
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;

  return (
    <>
      <section className="rounded-3xl bg-gradient-to-r from-kirana-900 via-kirana-800 to-saffron-600 text-white p-6 sm:p-8 shadow-lg">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center text-center sm:text-left gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white p-2 shadow-md shrink-0 flex items-center justify-center">
              <img
                src="/kirana-logo.webp"
                alt="Kirana 2.0 App Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 bg-white/15 px-3 py-0.5 rounded-full text-[11px] font-bold mb-1.5">
                <Smartphone className="w-3.5 h-3.5 text-saffron-200" />
                <span>Kirana 2.0 Mobile &amp; Desktop App</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Download Kirana 2.0 App &amp; Share With Family
              </h2>
              <p className="text-xs sm:text-sm text-green-100 mt-1 max-w-xl">
                Apne phone ya computer par 1-click mein Kirana 2.0 install karein — fast ordering,
                My Ration list, My Khata aur GST bills seedha app mein!
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleDownloadClick}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-kirana-900 hover:bg-green-50 font-extrabold text-sm shadow-md transition"
            >
              {installed ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-kirana-700" />
                  <span>App Installed</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 text-kirana-700" />
                  <span>Download App</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleShareClick}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-saffron-500 hover:bg-saffron-600 text-white font-extrabold text-sm shadow-md transition"
            >
              <Share2 className="w-4 h-4" />
              <span>Share App</span>
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="mt-4 text-center sm:text-right text-xs font-semibold text-green-100">
            {statusMsg}
          </div>
        )}
      </section>

      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl text-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src="/kirana-logo.webp"
                  alt="Kirana 2.0 Logo"
                  className="w-10 h-10 object-contain rounded-xl border border-slate-200 p-1"
                />
                <div>
                  <h3 className="font-extrabold text-base text-slate-900">Install Kirana 2.0 App</h3>
                  <p className="text-xs text-slate-500">Apna Kirana, Apno Ka Bharosa!</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600 bg-stone-50 rounded-2xl p-4 border border-slate-200/80">
              <div>
                <p className="font-bold text-slate-900">Android (Chrome / Edge):</p>
                <p>Browser menu (⋮) kholein → <strong>Install app</strong> ya <strong>Add to Home screen</strong> tap karein.</p>
              </div>
              <div>
                <p className="font-bold text-slate-900">iPhone / iPad (Safari):</p>
                <p>Bottom <strong>Share</strong> icon tap karein → <strong>Add to Home Screen</strong> select karein.</p>
              </div>
              <div>
                <p className="font-bold text-slate-900">Desktop (Chrome / Edge):</p>
                <p>Address bar ke right side mein <strong>Install Kirana 2.0</strong> icon par click karein.</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white text-xs font-bold transition"
              >
                <Copy className="w-4 h-4" /> Copy App Link
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-bold transition"
              >
                <MessageCircle className="w-4 h-4" /> WhatsApp Share
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
