import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/*
  Google Analytics, loaded off the critical path.

  initializeGA() waits for the window load event and then an idle period before
  pulling in react-ga4 (and with it gtag.js), so analytics never competes with the
  app bundle, fonts or the LCP paint. Page views that happen before GA is ready
  are queued and sent once it is.
*/

let ga = null; // the ReactGA module once initialised
let pending = []; // page views recorded before GA was ready

const trackingAllowed = () => {
  try {
    if (navigator.doNotTrack === '1') return false;
    if (localStorage.getItem('analytics-opt-out') === 'true') return false;
  } catch {
    // localStorage can throw in private modes; treat as allowed.
  }
  return true;
};

const sendPageView = (page) => {
  ga.send({ hitType: 'pageview', page, title: document.title });
};

const whenIdle = (fn) => {
  if ('requestIdleCallback' in window) window.requestIdleCallback(fn, { timeout: 4000 });
  else setTimeout(fn, 1500);
};

const afterLoad = (fn) => {
  if (document.readyState === 'complete') fn();
  else window.addEventListener('load', fn, { once: true });
};

let initStarted = false;
export const initializeGA = (measurementId) => {
  if (!measurementId || initStarted || !trackingAllowed()) return;
  initStarted = true;

  afterLoad(() =>
    whenIdle(async () => {
      const { default: ReactGA } = await import('react-ga4');
      // Page views are sent manually on route change; stop gtag sending a duplicate.
      ReactGA.initialize(measurementId, { gtagOptions: { send_page_view: false } });
      ga = ReactGA;
      pending.forEach(sendPageView);
      pending = [];
    })
  );
};

/** Sends one GA4 page view per route change. */
export const useAnalytics = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!initStarted) return;
    if (ga) sendPageView(pathname);
    else pending.push(pathname);
  }, [pathname]);
};
