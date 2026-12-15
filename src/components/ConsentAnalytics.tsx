'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';

const GA_ID = process.env.NEXT_PUBLIC_GA_ID;

type Consent = 'granted' | 'denied';

function gtagUpdate(choice: Consent) {
  const w = window as unknown as { gtag?: (...a: unknown[]) => void };
  w.gtag?.('consent', 'update', {
    analytics_storage: choice,
    ad_storage: choice,
    ad_user_data: choice,
    ad_personalization: choice,
  });
}

export function ConsentAnalytics() {
  const [asked, setAsked] = useState(true);

  useEffect(() => {
    setAsked(localStorage.getItem('lgpd_consent') !== null);
  }, []);

  if (!GA_ID) return null;

  const choose = (choice: Consent) => {
    localStorage.setItem('lgpd_consent', choice);
    gtagUpdate(choice);
    setAsked(true);
  };

  return (
    <>
      <Script id="consent-default" strategy="afterInteractive">{`
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        window.gtag = gtag;
        var s = localStorage.getItem('lgpd_consent') === 'granted' ? 'granted' : 'denied';
        gtag('consent','default',{ad_storage:s,ad_user_data:s,ad_personalization:s,analytics_storage:s,wait_for_update:500});
        gtag('js', new Date());
        gtag('config','${GA_ID}',{anonymize_ip:true});
      `}</Script>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
      {!asked && (
        <div
          role="dialog"
          aria-label="Cookies"
          style={{ position: 'fixed', bottom: '1rem', right: '1rem', zIndex: 50, maxWidth: '20rem' }}
          className="rounded-lg border border-black/20 bg-white p-4 text-sm text-black shadow-lg"
        >
          <p>Usamos cookies de analytics apenas com o seu consentimento (LGPD).{' '}
            <a href="/privacidade" className="font-bold underline">Saiba mais</a>.
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" className="rounded bg-black px-3 py-1 text-white" onClick={() => choose('granted')}>
              Aceitar
            </button>
            <button type="button" className="rounded border border-black px-3 py-1" onClick={() => choose('denied')}>
              Apenas essenciais
            </button>
          </div>
        </div>
      )}
    </>
  );
}
