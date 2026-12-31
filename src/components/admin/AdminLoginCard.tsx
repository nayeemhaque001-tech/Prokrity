import React, { useState } from 'react';
import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  User,
} from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  Leaf,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { Language } from '../../types';
import { auth, BOOTSTRAP_ADMIN_EMAIL, googleProvider } from '../../lib/firebase';

interface AdminLoginCardProps {
  lang: Language;
  currentUser: User | null;
  authError: string | null;
  onGoHome: () => void;
  onSignOut: () => void;
}

export const AdminLoginCard: React.FC<AdminLoginCardProps> = ({
  lang,
  currentUser,
  authError,
  onGoHome,
  onSignOut,
}) => {
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [email, setEmail] = useState(BOOTSTRAP_ADMIN_EMAIL);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  const isBn = lang === 'bn';

  const handleGoogleLogin = async () => {
    setLocalError(null);
    setInfoMessage(null);
    setSubmitting(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setLocalError(
        msg.includes('popup-closed')
          ? isBn
            ? 'লগইন উইন্ডোটি বন্ধ করা হয়েছে।'
            : 'Sign-in window was closed.'
          : msg
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMessage(null);
    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('auth/operation-not-allowed') ||
        msg.includes('auth/configuration-not-found')
      ) {
        setLocalError(
          isBn
            ? 'Firebase Console-এ Email/Password চালু করা নেই। অনুগ্রহ করে উপরের Google Sign-In বাটন ব্যবহার করুন অথবা Firebase Console থেকে Email/Password সক্রিয় করুন।'
            : 'Email/Password sign-in is not enabled in Firebase Console yet. Use Google Sign-In above, or enable Email/Password under Authentication → Sign-in method in Firebase Console.'
        );
      } else if (
        msg.includes('auth/invalid-credential') ||
        msg.includes('auth/wrong-password') ||
        msg.includes('auth/user-not-found')
      ) {
        setLocalError(
          isBn
            ? 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়। আপনি Google Sign-In দিয়েও প্রবেশ করতে পারেন।'
            : 'Invalid email or password. You can also sign in with Google.'
        );
      } else {
        setLocalError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    const targetEmail = email.trim();
    if (!targetEmail) {
      setLocalError(
        isBn
          ? 'পাসওয়ার্ড রিসেট করতে প্রথমে ইমেইল ঠিকানা লিখুন।'
          : 'Enter your email address first to reset your password.'
      );
      return;
    }
    setLocalError(null);
    setInfoMessage(null);
    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, targetEmail);
      setInfoMessage(
        isBn
          ? `${targetEmail} ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে। ইনবক্স/স্প্যাম চেক করুন।`
          : `Password reset link sent to ${targetEmail}. Check your inbox or spam folder.`
      );
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyUid = () => {
    if (!currentUser?.uid) return;
    void navigator.clipboard?.writeText(currentUser.uid);
    setCopiedUid(true);
    window.setTimeout(() => setCopiedUid(false), 2000);
  };

  const displayError = localError || authError;

  return (
    <div className="flex-1 flex items-center justify-center px-gutter-md py-gutter-xl bg-light-surface">
      <div className="w-full max-w-md rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg">
        {/* Brand & Title */}
        <div className="flex flex-col items-center text-center gap-gutter-xs">
          <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-light-primary text-light-on-primary mb-1">
            <Leaf className="w-6 h-6" aria-hidden="true" />
          </span>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            {isBn ? 'এডমিন ড্যাশবোর্ড লগইন' : 'Admin Dashboard Sign In'}
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant max-w-xs">
            {isBn
              ? 'প্রকৃতি প্যান্ট্রির পুরো ওয়েবসাইট, পণ্য, অর্ডার ও স্টোর সেটিংস পরিচালনা করতে অনুমোদিত অ্যাকাউন্ট দিয়ে সাইন ইন করুন।'
              : 'Sign in with an authorized account to manage website content, products, orders, support, and access roles.'}
          </p>
        </div>

        {/* Non-admin signed in warning with copyable UID */}
        {currentUser && (
          <div className="rounded-lg bg-light-error-container/60 border border-light-error/30 p-gutter-md flex flex-col gap-gutter-xs text-center">
            <p className="font-label text-label-md text-light-on-error-container">
              {isBn
                ? 'এই অ্যাকাউন্টে এডমিন এক্সেস নেই'
                : 'This account does not have admin access'}
            </p>
            <p className="font-mono text-body-sm text-light-on-error-container break-all">
              {currentUser.email}
            </p>
            <div className="mt-1 rounded-md bg-light-surface-container-lowest/80 border border-light-outline-variant px-2.5 py-2 flex items-center justify-between gap-2 text-left">
              <div className="min-w-0">
                <span className="block text-[11px] font-label text-light-on-surface-variant">
                  {isBn ? 'আপনার UID (এডমিনের কাছে পাঠান):' : 'Your UID (send to Super Admin):'}
                </span>
                <span className="font-mono text-[12px] text-light-on-surface break-all">
                  {currentUser.uid}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyUid}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-light-outline-variant bg-light-surface-container-low font-label text-[11px] text-light-primary shrink-0 cursor-pointer"
              >
                {copiedUid ? (
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copiedUid ? (isBn ? 'কপিড' : 'Copied') : isBn ? 'কপি' : 'Copy'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="mt-1 inline-flex items-center justify-center gap-1.5 px-gutter-md py-2 rounded-full bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isBn ? 'লগআউট ও অন্য অ্যাকাউন্ট ব্যবহার করুন' : 'Sign Out & Switch Account'}</span>
            </button>
          </div>
        )}

        {/* Primary Google Sign-In */}
        <button
          type="button"
          disabled={submitting}
          onClick={handleGoogleLogin}
          className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60 transition-colors cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          <span>
            {submitting
              ? isBn
                ? 'যাচাই করা হচ্ছে...'
                : 'Verifying...'
              : isBn
                ? 'Google দিয়ে এডমিন সাইন ইন'
                : 'Sign in with Google'}
          </span>
        </button>

        {/* Divider toggle for Email/Password sign-in */}
        <div className="flex flex-col gap-gutter-sm border-t border-light-outline-variant pt-gutter-md">
          <button
            type="button"
            onClick={() => setShowEmailForm((prev) => !prev)}
            className="inline-flex items-center justify-center gap-1.5 font-label text-label-md text-light-primary hover:underline cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {showEmailForm
                ? isBn
                  ? 'ইমেইল ফর্ম লুকান'
                  : 'Hide email form'
                : isBn
                  ? 'ইমেইল ও পাসওয়ার্ড দিয়ে সাইন ইন'
                  : 'Sign in with email & password'}
            </span>
          </button>

          {showEmailForm && (
            <form onSubmit={handleEmailLogin} className="flex flex-col gap-gutter-sm pt-1">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="admin-email"
                  className="font-label text-label-sm text-light-on-surface-variant"
                >
                  {isBn ? 'এডমিন ইমেইল' : 'Admin Email'}
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="admin-password"
                  className="font-label text-label-sm text-light-on-surface-variant"
                >
                  {isBn ? 'পাসওয়ার্ড' : 'Password'}
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </div>
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handlePasswordReset()}
                  className="inline-flex items-center gap-1 font-label text-label-sm text-light-secondary hover:underline cursor-pointer"
                >
                  <KeyRound className="w-3 h-3" aria-hidden="true" />
                  <span>{isBn ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?'}</span>
                </button>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full px-gutter-lg py-2.5 rounded-full bg-light-surface-container-lowest border border-light-primary text-light-primary font-label text-label-lg hover:bg-light-surface-variant disabled:opacity-60 transition-colors cursor-pointer"
              >
                {isBn ? 'সাইন ইন করুন' : 'Sign In'}
              </button>
            </form>
          )}
        </div>

        {infoMessage && (
          <p className="rounded-lg bg-light-primary/10 border border-light-primary/25 p-gutter-sm font-body text-body-sm text-light-primary text-center">
            {infoMessage}
          </p>
        )}

        {displayError && (
          <p className="rounded-lg bg-light-error-container/50 border border-light-error/30 p-gutter-sm font-body text-body-sm text-light-on-error-container text-center">
            {displayError}
          </p>
        )}

        <div className="flex flex-col items-center gap-gutter-xs text-center border-t border-light-outline-variant pt-gutter-md">
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {isBn ? 'অনুমোদিত প্রাথমিক সুপার এডমিন:' : 'Authorized primary super admin:'}{' '}
            <span className="font-mono text-light-primary">{BOOTSTRAP_ADMIN_EMAIL}</span>
          </p>
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-1 font-label text-label-md text-light-on-surface-variant hover:text-light-primary cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isBn ? 'স্টোরফ্রন্টে ফিরে যান' : 'Back to Storefront'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
