// All user-facing text lives here so Arabic can be added later.
// New screens use these strings; the older prototype text moves here step by step.
export const T = {
  appName: 'My money',
  loading: 'Loading…',
  signOut: 'Sign out',
  morning: 'Good morning',
  afternoon: 'Good afternoon',
  evening: 'Good evening',

  // sign-in screen
  authTagline: 'Your money, split into envelopes. Private to you.',
  withGoogle: 'Continue with Google',
  or: 'or',
  name: 'Your name',
  email: 'Email',
  password: 'Password',
  passwordNew: 'Password (at least 6 characters)',
  signIn: 'Sign in',
  createAccount: 'Create account',
  sendReset: 'Send reset link',
  titleSignIn: 'Sign in',
  titleSignUp: 'Create your account',
  titleReset: 'Reset your password',
  forgot: 'Forgot password?',
  needAccount: 'New here? Create an account',
  haveAccount: 'I already have an account',
  backToSignIn: 'Back to sign in',
  resetSent: 'If that email has an account, a link to reset the password is on its way. Check your inbox and spam folder.',
  working: 'One moment…',

  // install banner
  installBtn: 'Install',
  installLater: 'Not now',
  installAndroid: '<b>Install My Money</b> on your phone. It opens like a normal app and works offline.',
  installIOS: '<b>Install My Money:</b> tap the Share button <span aria-hidden="true">⬆︎</span> at the bottom of Safari, then <b>Add to Home Screen</b>.',
  installMenu: '<b>Install My Money:</b> open this page in Chrome, tap the menu <span aria-hidden="true">⋮</span>, then <b>Install app</b> or <b>Add to Home screen</b>.',

  // sign-in errors
  errors: {
    'auth/invalid-email': 'That email address doesn’t look right.',
    'auth/missing-email': 'Enter your email address.',
    'auth/missing-password': 'Enter your password.',
    'auth/invalid-credential': 'Email or password is wrong.',
    'auth/wrong-password': 'Email or password is wrong.',
    'auth/user-not-found': 'Email or password is wrong.',
    'auth/email-already-in-use': 'There is already an account with this email. Sign in instead.',
    'auth/weak-password': 'Use a password with at least 6 characters.',
    'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.',
    'auth/network-request-failed': 'No internet connection. Check it and try again.',
    'auth/user-disabled': 'This account has been turned off.',
    'auth/unauthorized-domain': 'Sign-in isn’t allowed from this address yet.',
    default: 'Something went wrong. Try again.',
  },
};
