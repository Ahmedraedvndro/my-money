// Sign-in screen: Google, email + password, create account, forgot password.
import {
  onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, GoogleAuthProvider,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile,
  sendPasswordResetEmail, signOut,
} from 'firebase/auth';
import { auth } from './firebase.js';
import { T } from './strings.js';

const $ = s => document.querySelector(s);
let mode = 'in'; // 'in' | 'up' | 'reset'

function setMode(m) {
  mode = m;
  $('#authTitle').textContent = { in: T.titleSignIn, up: T.titleSignUp, reset: T.titleReset }[m];
  $('#authNameRow').hidden = m !== 'up';
  $('#authPassRow').hidden = m === 'reset';
  $('#authPass').autocomplete = m === 'up' ? 'new-password' : 'current-password';
  $('#authPassLbl').textContent = m === 'up' ? T.passwordNew : T.password;
  $('#authGo').textContent = { in: T.signIn, up: T.createAccount, reset: T.sendReset }[m];
  $('#authForgot').hidden = m !== 'in';
  $('#authSwitch').textContent = m === 'in' ? T.needAccount : m === 'up' ? T.haveAccount : T.backToSignIn;
  $('#authGoogleBox').hidden = m === 'reset';
  msg('');
}

function msg(text, ok) {
  const el = $('#authMsg');
  el.textContent = text;
  el.className = 'hint' + (text && !ok ? ' warn' : '');
}
const errText = e => T.errors[e?.code] || T.errors.default;

function busy(on) {
  document.querySelectorAll('#authV button').forEach(b => { b.disabled = on; });
  if (on) msg(T.working, true);
}

function fillText() {
  $('#authTag').textContent = T.authTagline;
  $('#authGoogle').lastChild.textContent = T.withGoogle;
  $('#authOr').textContent = T.or;
  $('#authNameLbl').textContent = T.name;
  $('#authEmailLbl').textContent = T.email;
  $('#authForgot').textContent = T.forgot;
  $('#signOut').textContent = T.signOut;
}

async function google() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  busy(true);
  // In the installed app (home-screen icon) pop-up windows are unreliable,
  // especially on iPhone, so go to Google's page and come back instead.
  if (installed()) return signInWithRedirect(auth, provider);
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') {
      return signInWithRedirect(auth, provider);
    }
    busy(false);
    if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') msg('');
    else msg(errText(e));
    return;
  }
  busy(false);
}

let onUser = () => {};
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

async function submit(e) {
  e.preventDefault();
  const email = $('#authEmail').value.trim();
  const pass = $('#authPass').value;
  busy(true);
  try {
    if (mode === 'reset') {
      await sendPasswordResetEmail(auth, email);
      busy(false);
      msg(T.resetSent, true);
      return;
    }
    if (mode === 'up') {
      const name = $('#authName').value.trim();
      const cred = await createUserWithEmailAndPassword(auth, email, pass);
      if (name) {
        await updateProfile(cred.user, { displayName: name });
        onUser(cred.user); // refresh the name shown in the header
      }
    } else {
      await signInWithEmailAndPassword(auth, email, pass);
    }
    busy(false);
    msg('');
  } catch (err) {
    busy(false);
    // A missing email is reported as invalid-email; say it plainly.
    msg(!email && err.code === 'auth/invalid-email' ? T.errors['auth/missing-email'] : errText(err));
  }
}

export const displayName = u => u.displayName || (u.email || '').split('@')[0];

/** Shows the sign-in screen or the app. Calls onIn(user) when someone is signed in. */
export function initAuth({ onIn, onOut }) {
  onUser = onIn;
  fillText();
  setMode('in');
  $('#authGoogle').addEventListener('click', google);
  $('#authF').addEventListener('submit', submit);
  $('#authForgot').addEventListener('click', () => setMode('reset'));
  $('#authSwitch').addEventListener('click', () => setMode(mode === 'in' ? 'up' : 'in'));
  $('#signOut').addEventListener('click', () => signOut(auth));
  // Coming back from Google's page: show a message if that sign-in failed.
  getRedirectResult(auth).catch(e => msg(errText(e)));

  onAuthStateChanged(auth, user => {
    document.body.dataset.auth = user ? 'in' : 'out';
    if (user) onIn(user);
    else onOut();
  });
}
