// "Install the app" banner and the service worker that makes it work offline.
import { T } from './strings.js';

const KEY = 'mymoney-install-dismissed';
const WAIT_DAYS = 14;
const $ = s => document.querySelector(s);

const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // iPad in desktop mode
const isPhone = () => matchMedia('(pointer: coarse)').matches;

function dismissedRecently() {
  const t = Number(localStorage.getItem(KEY) || 0);
  return Date.now() - t < WAIT_DAYS * 864e5;
}

let deferred = null; // Android/Chrome's own install prompt, saved for our button

function show(text, withButton) {
  if (isStandalone() || dismissedRecently()) return;
  $('#instT').innerHTML = text;
  $('#instGo').hidden = !withButton;
  $('#inst').hidden = false;
}
function hide(remember) {
  $('#inst').hidden = true;
  if (remember) localStorage.setItem(KEY, String(Date.now()));
}

export function initInstall() {
  $('#instGo').textContent = T.installBtn;
  $('#instNo').textContent = T.installLater;
  $('#instNo').addEventListener('click', () => hide(true));
  $('#instGo').addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    const { outcome } = await deferred.userChoice;
    deferred = null;
    hide(outcome !== 'accepted');
  });

  // Android (Chrome, Samsung Internet, Edge): the browser offers a real install button.
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e;
    show(T.installAndroid, true);
  });
  addEventListener('appinstalled', () => hide(false));

  // iPhone/iPad: Safari has no install button, so explain the Share menu steps.
  if (isIOS()) show(T.installIOS, false);
  // Other phones where the browser gave no prompt (e.g. opened inside WhatsApp):
  // after a moment, explain the browser menu.
  else if (isPhone()) setTimeout(() => { if (!deferred) show(T.installMenu, false); }, 4000);

  // Offline support. Only in the built app: during `npm run dev` it would get in the way.
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }
}
