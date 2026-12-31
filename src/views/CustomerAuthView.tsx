import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ConfirmationResult,
  createUserWithEmailAndPassword,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Leaf,
  LogOut,
  Mail,
  MailCheck,
  Phone,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import {
  AuthProviderType,
  Language,
  OrderRecord,
  OrderStatus,
  UserProfile,
} from '../types';
import { auth, facebookProvider, googleProvider } from '../lib/firebase';
import {
  fetchOrdersForUser,
  fetchUserProfile,
  upsertUserProfile,
} from '../services/storeService';
import { formatNum, formatPrice } from '../utils/format';

interface CustomerAuthViewProps {
  lang: Language;
  currentUser: User | null;
  userProfile: UserProfile | null;
  brandName: string;
  onGoHome: () => void;
  onProfileUpdated: (profile: UserProfile | null) => void;
  onToast: (msg: string) => void;
}

type AuthMode = 'login' | 'signup' | 'forgot';
type AuthMethod = 'email' | 'phone';
type AccountTab = 'profile' | 'orders';

const ORDER_STATUS_LABELS: Record<OrderStatus, { bn: string; en: string; cls: string }> = {
  pending: { bn: 'অপেক্ষমাণ', en: 'Pending', cls: 'text-light-secondary' },
  confirmed: { bn: 'নিশ্চিত', en: 'Confirmed', cls: 'text-light-primary' },
  packing: { bn: 'প্যাকিং চলছে', en: 'Packing', cls: 'text-light-primary' },
  shipped: { bn: 'পাঠানো হয়েছে', en: 'Shipped', cls: 'text-light-primary' },
  delivered: { bn: 'ডেলিভারড', en: 'Delivered', cls: 'text-success' },
  cancelled: { bn: 'বাতিল', en: 'Cancelled', cls: 'text-light-error' },
};

function normalizePhoneToE164(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('+')) return cleaned;
  if (/^8801\d{9}$/.test(cleaned)) return `+${cleaned}`;
  if (/^01\d{9}$/.test(cleaned)) return `+88${cleaned}`;
  if (/^1\d{9}$/.test(cleaned)) return `+880${cleaned}`;
  return cleaned;
}

function detectProvider(user: User): AuthProviderType {
  const pid = user.providerData?.[0]?.providerId || '';
  if (pid.includes('google')) return 'google';
  if (pid.includes('facebook')) return 'facebook';
  if (pid.includes('phone')) return 'phone';
  return 'email';
}

function mapAuthError(err: unknown, isBn: boolean): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return isBn
        ? 'এই লগইন পদ্ধতিটি এখনো Firebase কনসোলে চালু করা হয়নি (Authentication → Sign-in method থেকে চালু করুন)।'
        : 'This sign-in provider is not enabled in Firebase Console yet (Authentication → Sign-in method).';
    case 'auth/unauthorized-domain':
      return isBn
        ? 'এই ডোমেইনটি Firebase Authentication → Authorized domains তালিকায় যুক্ত নেই।'
        : 'This domain is not added to Firebase Authentication → Authorized domains.';
    case 'auth/popup-closed-by-user':
      return isBn ? 'সাইন-ইন পপআপ বন্ধ করা হয়েছে।' : 'Sign-in popup was closed.';
    case 'auth/popup-blocked':
      return isBn
        ? 'ব্রাউজার পপআপ ব্লক করেছে। পপআপ অনুমতি দিয়ে আবার চেষ্টা করুন।'
        : 'Popup blocked by browser. Please allow popups and try again.';
    case 'auth/account-exists-with-different-credential':
      return isBn
        ? 'এই ইমেইলে অন্য একটি পদ্ধতিতে (যেমন Google/Email) আগেই একাউন্ট আছে। সেই পদ্ধতিতে লগইন করুন।'
        : 'An account already exists with this email using a different sign-in method.';
    case 'auth/email-already-in-use':
      return isBn
        ? 'এই ইমেইল দিয়ে আগেই একাউন্ট খোলা হয়েছে। লগইন করার চেষ্টা করুন।'
        : 'This email is already registered. Please sign in instead.';
    case 'auth/invalid-email':
      return isBn ? 'সঠিক ইমেইল ঠিকানা লিখুন।' : 'Please enter a valid email address.';
    case 'auth/weak-password':
      return isBn
        ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
        : 'Password must be at least 6 characters long.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return isBn
        ? 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।'
        : 'Incorrect email or password.';
    case 'auth/too-many-requests':
      return isBn
        ? 'অনেকবার চেষ্টা করা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
        : 'Too many attempts. Please wait a moment and try again.';
    case 'auth/invalid-phone-number':
      return isBn
        ? 'সঠিক ফোন নম্বর দিন (যেমন: 01711004820 বা +8801711004820)।'
        : 'Enter a valid phone number (e.g., 01711004820 or +8801711004820).';
    case 'auth/invalid-verification-code':
      return isBn
        ? 'ভুল OTP কোড দিয়েছেন। আবার যাচাই করুন।'
        : 'Invalid OTP code. Please check and try again.';
    case 'auth/code-expired':
      return isBn
        ? 'OTP কোডের মেয়াদ শেষ হয়ে গেছে। নতুন কোড পাঠান।'
        : 'OTP code has expired. Please request a new code.';
    case 'auth/captcha-check-failed':
      return isBn
        ? 'নিরাপত্তা যাচাই (reCAPTCHA) ব্যর্থ হয়েছে। আবার চেষ্টা করুন।'
        : 'Security verification (reCAPTCHA) failed. Please try again.';
    default:
      return err instanceof Error && err.message
        ? isBn
          ? 'প্রক্রিয়াটি সম্পন্ন করা যায়নি। তথ্য যাচাই করে আবার চেষ্টা করুন।'
          : 'Could not complete request. Please verify your details and try again.'
        : isBn
          ? 'একটি অপ্রত্যাশিত সমস্যা হয়েছে।'
          : 'An unexpected error occurred.';
  }
}

export const CustomerAuthView: React.FC<CustomerAuthViewProps> = ({
  lang,
  currentUser,
  userProfile,
  brandName,
  onGoHome,
  onProfileUpdated,
  onToast,
}) => {
  const isBn = lang === 'bn';

  const [mode, setMode] = useState<AuthMode>('login');
  const [method, setMethod] = useState<AuthMethod>('email');
  const [accountTab, setAccountTab] = useState<AccountTab>('profile');

  // Shared form fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Phone OTP fields
  const [phoneInput, setPhoneInput] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);

  // Feedback
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Profile editor state
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileAddress, setProfileAddress] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Orders state
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    auth.languageCode = isBn ? 'bn' : 'en';
  }, [isBn]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    return () => {
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch {
          // ignore cleanup errors
        }
        recaptchaVerifierRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (currentUser) {
      setProfileName(userProfile?.displayName || currentUser.displayName || '');
      setProfilePhone(userProfile?.phone || currentUser.phoneNumber || '');
      setProfileAddress(userProfile?.address || '');
    }
  }, [currentUser, userProfile]);

  const loadOrders = useCallback(async () => {
    if (!currentUser) return;
    setLoadingOrders(true);
    try {
      const list = await fetchOrdersForUser(currentUser.uid);
      setOrders(list);
    } finally {
      setLoadingOrders(false);
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser && accountTab === 'orders') {
      void loadOrders();
    }
  }, [currentUser, accountTab, loadOrders]);

  const clearFeedback = () => {
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const resetRecaptcha = () => {
    if (recaptchaVerifierRef.current) {
      try {
        recaptchaVerifierRef.current.clear();
      } catch {
        // ignore
      }
      recaptchaVerifierRef.current = null;
    }
  };

  const syncProfile = async (
    user: User,
    override?: { displayName?: string; phone?: string; provider?: AuthProviderType }
  ) => {
    const provider = override?.provider || detectProvider(user);
    await upsertUserProfile({
      uid: user.uid,
      displayName: override?.displayName || user.displayName || '',
      email: user.email || '',
      phone: override?.phone || user.phoneNumber || '',
      provider,
      emailVerified: Boolean(user.emailVerified),
      phoneVerified: Boolean(user.phoneNumber) || provider === 'phone',
    });
    const fresh = await fetchUserProfile(user.uid);
    onProfileUpdated(fresh);
  };

  const handleSocialSignIn = async (providerType: 'google' | 'facebook') => {
    clearFeedback();
    setBusy(true);
    try {
      const provider = providerType === 'google' ? googleProvider : facebookProvider;
      const cred = await signInWithPopup(auth, provider);
      await syncProfile(cred.user, { provider: providerType });
      onToast(
        isBn
          ? providerType === 'google'
            ? 'Google দিয়ে সফলভাবে লগইন হয়েছে'
            : 'Facebook দিয়ে সফলভাবে লগইন হয়েছে'
          : `Signed in with ${providerType === 'google' ? 'Google' : 'Facebook'}`
      );
    } catch (err) {
      setErrorMsg(mapAuthError(err, isBn));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const cleanEmail = email.trim();
    if (!cleanEmail) return;

    setBusy(true);
    try {
      if (mode === 'forgot') {
        await sendPasswordResetEmail(auth, cleanEmail);
        setInfoMsg(
          isBn
            ? 'পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে। ইনবক্স ও স্প্যাম ফোল্ডার চেক করুন।'
            : 'A password reset link has been sent to your email. Please check your inbox and spam folder.'
        );
        return;
      }

      if (mode === 'signup') {
        if (password.length < 6) {
          setErrorMsg(
            isBn
              ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
              : 'Password must be at least 6 characters.'
          );
          return;
        }
        if (password !== confirmPassword) {
          setErrorMsg(
            isBn
              ? 'দুটি পাসওয়ার্ড মেলেনি।'
              : 'Passwords do not match.'
          );
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        const cleanName = fullName.trim() || cleanEmail.split('@')[0];
        await updateProfile(cred.user, { displayName: cleanName });
        await sendEmailVerification(cred.user);
        setResendCooldown(60);
        await syncProfile(cred.user, {
          displayName: cleanName,
          phone: phoneInput.trim(),
          provider: 'email',
        });
        onToast(
          isBn
            ? 'একাউন্ট তৈরি হয়েছে! ইমেইল ভেরিফিকেশন লিংক পাঠানো হয়েছে।'
            : 'Account created! Verification email sent.'
        );
        return;
      }

      // Login
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      await syncProfile(cred.user);
      onToast(isBn ? 'সফলভাবে লগইন হয়েছে' : 'Signed in successfully');
    } catch (err) {
      setErrorMsg(mapAuthError(err, isBn));
    } finally {
      setBusy(false);
    }
  };

  const handleSendPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const e164 = normalizePhoneToE164(phoneInput);
    if (!/^\+\d{10,15}$/.test(e164)) {
      setErrorMsg(
        isBn
          ? 'সঠিক ফোন নম্বর দিন (যেমন: 01711004820 বা +8801711004820)।'
          : 'Enter a valid phone number (e.g., 01711004820 or +8801711004820).'
      );
      return;
    }

    setBusy(true);
    try {
      resetRecaptcha();
      const verifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
        size: 'normal',
      });
      recaptchaVerifierRef.current = verifier;
      const result = await signInWithPhoneNumber(auth, e164, verifier);
      setConfirmationResult(result);
      setResendCooldown(60);
      setInfoMsg(
        isBn
          ? `${e164} নম্বরে ৬ সংখ্যার ওটিপি (OTP) পাঠানো হয়েছে।`
          : `A 6-digit OTP code has been sent to ${e164}.`
      );
    } catch (err) {
      resetRecaptcha();
      setErrorMsg(mapAuthError(err, isBn));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult) return;
    clearFeedback();
    const code = otpCode.replace(/\D/g, '');
    if (code.length < 6) {
      setErrorMsg(
        isBn ? '৬ সংখ্যার ওটিপি কোড লিখুন।' : 'Please enter the 6-digit OTP code.'
      );
      return;
    }

    setBusy(true);
    try {
      const cred = await confirmationResult.confirm(code);
      const cleanName = fullName.trim();
      if (cleanName && !cred.user.displayName) {
        await updateProfile(cred.user, { displayName: cleanName });
      }
      await syncProfile(cred.user, {
        displayName: cleanName || cred.user.displayName || undefined,
        phone: cred.user.phoneNumber || normalizePhoneToE164(phoneInput),
        provider: 'phone',
      });
      setConfirmationResult(null);
      setOtpCode('');
      resetRecaptcha();
      onToast(
        isBn
          ? 'ফোন নম্বর যাচাই ও লগইন সফল হয়েছে!'
          : 'Phone verified and signed in!'
      );
    } catch (err) {
      setErrorMsg(mapAuthError(err, isBn));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckEmailVerified = async () => {
    if (!currentUser) return;
    clearFeedback();
    setBusy(true);
    try {
      await currentUser.reload();
      const reloaded = auth.currentUser;
      if (reloaded?.emailVerified) {
        await syncProfile(reloaded);
        setInfoMsg(
          isBn
            ? 'আপনার ইমেইল সফলভাবে ভেরিফাই হয়েছে!'
            : 'Your email is now verified!'
        );
        onToast(isBn ? 'ইমেইল ভেরিফাই সম্পন্ন' : 'Email verified');
      } else {
        setErrorMsg(
          isBn
            ? 'ইমেইল এখনো ভেরিফাই হয়নি। ইনবক্সের লিংকে ক্লিক করে আবার চেষ্টা করুন।'
            : 'Email is not verified yet. Please click the link in your inbox and retry.'
        );
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err, isBn));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerificationEmail = async () => {
    if (!currentUser || resendCooldown > 0) return;
    clearFeedback();
    setBusy(true);
    try {
      await sendEmailVerification(currentUser);
      setResendCooldown(60);
      setInfoMsg(
        isBn
          ? 'নতুন ভেরিফিকেশন লিংক আপনার ইমেইলে পাঠানো হয়েছে।'
          : 'A new verification link has been sent to your email.'
      );
    } catch (err) {
      setErrorMsg(mapAuthError(err, isBn));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSavingProfile(true);
    clearFeedback();
    try {
      const cleanName = profileName.trim() || currentUser.displayName || 'Customer';
      await updateProfile(currentUser, { displayName: cleanName });
      await upsertUserProfile({
        uid: currentUser.uid,
        displayName: cleanName,
        email: currentUser.email || userProfile?.email || '',
        phone: profilePhone.trim(),
        address: profileAddress.trim(),
        provider: userProfile?.provider || detectProvider(currentUser),
        emailVerified: Boolean(currentUser.emailVerified),
        phoneVerified: Boolean(currentUser.phoneNumber || userProfile?.phoneVerified),
      });
      const updated = await fetchUserProfile(currentUser.uid);
      onProfileUpdated(updated);
      onToast(isBn ? 'প্রোফাইল সংরক্ষিত হয়েছে' : 'Profile saved');
    } catch {
      setErrorMsg(
        isBn ? 'প্রোফাইল সংরক্ষণ করা যায়নি।' : 'Could not save profile.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    onProfileUpdated(null);
    setOrders([]);
    setConfirmationResult(null);
    clearFeedback();
    onToast(isBn ? 'সফলভাবে লগআউট হয়েছে' : 'Signed out successfully');
  };

  // SIGNED-IN CUSTOMER ACCOUNT VIEW
  if (currentUser) {
    const provider = userProfile?.provider || detectProvider(currentUser);
    const needsEmailVerification =
      Boolean(currentUser.email) && !currentUser.emailVerified && provider === 'email';
    const displayLabel =
      userProfile?.displayName ||
      currentUser.displayName ||
      currentUser.email ||
      currentUser.phoneNumber ||
      (isBn ? 'গ্রাহক' : 'Customer');
    const avatarLetter = displayLabel.charAt(0).toUpperCase();

    return (
      <main className="flex-1 max-w-5xl w-full mx-auto px-gutter-md lg:px-page-margin py-gutter-xl flex flex-col gap-gutter-lg">
        <button
          type="button"
          onClick={onGoHome}
          className="self-start inline-flex items-center gap-1.5 font-label text-label-md text-light-primary hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{isBn ? 'স্টোরে ফিরে যান' : 'Back to Store'}</span>
        </button>

        {/* Account Header Card */}
        <section className="rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md min-w-0">
            <span className="w-14 h-14 rounded-full bg-light-primary text-light-on-primary inline-flex items-center justify-center font-headline text-headline-md shrink-0">
              {avatarLetter}
            </span>
            <div className="min-w-0">
              <h1 className="font-headline text-headline-sm text-light-on-surface truncate">
                {displayLabel}
              </h1>
              <div className="flex flex-wrap items-center gap-2 mt-0.5 text-body-sm text-light-on-surface-variant">
                {currentUser.email && (
                  <span className="font-mono truncate">{currentUser.email}</span>
                )}
                {currentUser.phoneNumber && (
                  <span className="font-mono">{currentUser.phoneNumber}</span>
                )}
                {!needsEmailVerification ? (
                  <span className="inline-flex items-center gap-1 text-success font-label text-label-sm">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    {isBn ? 'ভেরিফাইড' : 'Verified'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-light-secondary font-label text-label-sm">
                    <MailCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    {isBn ? 'ইমেইল ভেরিফিকেশন বাকি' : 'Verification pending'}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded-full border border-light-error/40 bg-light-error-container/20 text-light-error font-label text-label-md hover:bg-light-error-container/40 cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>{isBn ? 'লগআউট' : 'Sign Out'}</span>
          </button>
        </section>

        {/* Email Verification Notice */}
        {needsEmailVerification && (
          <section className="rounded-xl bg-light-secondary/10 border border-light-secondary/40 p-gutter-lg flex flex-col gap-gutter-sm">
            <div className="flex items-start gap-gutter-sm">
              <MailCheck className="w-5 h-5 text-light-secondary shrink-0 mt-0.5" aria-hidden="true" />
              <div className="flex flex-col gap-1">
                <h2 className="font-title text-title-md text-light-on-surface">
                  {isBn
                    ? 'আপনার ইমেইল যাচাই করুন'
                    : 'Verify Your Email Address'}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {isBn
                    ? `${currentUser.email} ঠিকানায় একটি ভেরিফিকেশন লিংক পাঠানো হয়েছে। ইনবক্স (বা স্প্যাম ফোল্ডার) থেকে লিংকে ক্লিক করে নিচের বাটনে চাপ দিন।`
                    : `We sent a verification link to ${currentUser.email}. Click the link in your inbox (or spam folder), then press the button below.`}
                </p>
              </div>
            </div>
            {errorMsg && (
              <p className="font-body text-body-sm text-light-error">{errorMsg}</p>
            )}
            {infoMsg && (
              <p className="font-body text-body-sm text-success">{infoMsg}</p>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCheckEmailVerified()}
                className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-60 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>{isBn ? 'আমি ভেরিফাই করেছি' : 'I Have Verified'}</span>
              </button>
              <button
                type="button"
                disabled={busy || resendCooldown > 0}
                onClick={() => void handleResendVerificationEmail()}
                className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded-full border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md hover:border-light-primary disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {resendCooldown > 0
                    ? isBn
                      ? `আবার পাঠান (${formatNum(resendCooldown, lang)} সে.)`
                      : `Resend (${resendCooldown}s)`
                    : isBn
                      ? 'লিংক পুনরায় পাঠান'
                      : 'Resend Link'}
                </span>
              </button>
            </div>
          </section>
        )}

        {/* Account Tabs */}
        <div className="flex items-center gap-2 border-b border-light-outline-variant">
          <button
            type="button"
            onClick={() => setAccountTab('profile')}
            className={`inline-flex items-center gap-1.5 px-gutter-md py-2.5 font-label text-label-md border-b-2 transition-colors cursor-pointer ${
              accountTab === 'profile'
                ? 'border-light-primary text-light-primary'
                : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <UserIcon className="w-4 h-4" aria-hidden="true" />
            <span>{isBn ? 'আমার প্রোফাইল' : 'My Profile'}</span>
          </button>
          <button
            type="button"
            onClick={() => setAccountTab('orders')}
            className={`inline-flex items-center gap-1.5 px-gutter-md py-2.5 font-label text-label-md border-b-2 transition-colors cursor-pointer ${
              accountTab === 'orders'
                ? 'border-light-primary text-light-primary'
                : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <ClipboardList className="w-4 h-4" aria-hidden="true" />
            <span>{isBn ? 'আমার অর্ডারসমূহ' : 'My Orders'}</span>
          </button>
        </div>

        {/* Profile Tab */}
        {accountTab === 'profile' && (
          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg max-w-xl flex flex-col gap-gutter-md"
          >
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'পূর্ণ নাম' : 'Full Name'}
              </span>
              <input
                type="text"
                required
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md focus:outline-none focus:border-light-primary"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'ফোন নম্বর' : 'Phone Number'}
              </span>
              <input
                type="tel"
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                placeholder="017XX-XXXXXX"
                className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3.5 py-2.5 font-mono text-body-md focus:outline-none focus:border-light-primary"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'ডিফল্ট ডেলিভারি ঠিকানা' : 'Default Delivery Address'}
              </span>
              <textarea
                rows={3}
                value={profileAddress}
                onChange={(e) => setProfileAddress(e.target.value)}
                placeholder={
                  isBn
                    ? 'বাসা, রোড, এলাকা, শহর'
                    : 'House, road, area, city'
                }
                className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md focus:outline-none focus:border-light-primary"
              />
            </label>
            {errorMsg && !needsEmailVerification && (
              <p className="font-body text-body-sm text-light-error">{errorMsg}</p>
            )}
            <button
              type="submit"
              disabled={savingProfile}
              className="self-start px-gutter-lg py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-60 cursor-pointer"
            >
              {savingProfile
                ? isBn
                  ? 'সংরক্ষণ হচ্ছে...'
                  : 'Saving...'
                : isBn
                  ? 'প্রোফাইল সংরক্ষণ করুন'
                  : 'Save Profile'}
            </button>
          </form>
        )}

        {/* Orders Tab */}
        {accountTab === 'orders' && (
          <div className="rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
            {loadingOrders ? (
              <p className="p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
                {isBn ? 'অর্ডার লোড হচ্ছে...' : 'Loading orders...'}
              </p>
            ) : orders.length === 0 ? (
              <div className="p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {isBn
                    ? 'আপনার একাউন্টে এখনো কোনো অর্ডার নেই।'
                    : 'You have not placed any orders from this account yet.'}
                </p>
                <button
                  type="button"
                  onClick={onGoHome}
                  className="px-gutter-md py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
                >
                  {isBn ? 'কেনাকাটা শুরু করুন' : 'Start Shopping'}
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
                    <tr>
                      <th className="px-gutter-md py-3">{isBn ? 'অর্ডার ID' : 'Order ID'}</th>
                      <th className="px-gutter-md py-3">{isBn ? 'তারিখ' : 'Date'}</th>
                      <th className="px-gutter-md py-3">{isBn ? 'পণ্য' : 'Items'}</th>
                      <th className="px-gutter-md py-3">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
                      <th className="px-gutter-md py-3 text-right">{isBn ? 'মোট' : 'Total'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                    {orders.map((o) => (
                      <tr key={o.orderId}>
                        <td className="px-gutter-md py-3 font-mono text-light-primary">
                          #{o.orderId}
                        </td>
                        <td className="px-gutter-md py-3 font-mono text-light-on-surface-variant whitespace-nowrap">
                          {new Date(o.createdAt).toLocaleDateString(isBn ? 'bn-BD' : 'en-US')}
                        </td>
                        <td className="px-gutter-md py-3">
                          {formatNum(o.itemCount, lang)}
                        </td>
                        <td className={`px-gutter-md py-3 font-label ${ORDER_STATUS_LABELS[o.status].cls}`}>
                          {isBn ? ORDER_STATUS_LABELS[o.status].bn : ORDER_STATUS_LABELS[o.status].en}
                        </td>
                        <td className="px-gutter-md py-3 font-mono text-right text-light-primary tabular-nums">
                          {formatPrice(o.total, lang)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>
    );
  }

  // SIGNED-OUT LOGIN / SIGNUP / FORGOT PASSWORD PAGE
  return (
    <main className="flex-1 max-w-5xl w-full mx-auto px-gutter-md lg:px-page-margin py-gutter-xl flex flex-col gap-gutter-md">
      <button
        type="button"
        onClick={onGoHome}
        className="self-start inline-flex items-center gap-1.5 font-label text-label-md text-light-primary hover:underline cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>{isBn ? 'স্টোরে ফিরে যান' : 'Back to Store'}</span>
      </button>

      <div className="rounded-2xl overflow-hidden border border-light-outline-variant bg-light-surface-container-lowest shadow-sm grid grid-cols-1 lg:grid-cols-12">
        {/* Left Branded Welcome Column */}
        <div className="lg:col-span-5 bg-light-primary text-light-on-primary p-gutter-xl flex flex-col justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-md">
            <span className="w-12 h-12 rounded-full bg-light-on-primary/15 inline-flex items-center justify-center">
              <Leaf className="w-6 h-6" aria-hidden="true" />
            </span>
            <h1 className="font-headline text-headline-md leading-tight">
              {brandName}
            </h1>
            <p className="font-body text-body-md text-light-on-primary/85 leading-relaxed">
              {isBn
                ? 'একাউন্ট খুলে দ্রুত অর্ডার করুন, ডেলিভারি ঠিকানা সংরক্ষণ করুন এবং যেকোনো সময় আপনার অর্ডারের অবস্থান দেখুন।'
                : 'Sign in or create an account for faster checkout, saved delivery addresses, and live order history.'}
            </p>
          </div>
          <ul className="flex flex-col gap-2 font-label text-label-md text-light-on-primary/90">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isBn ? 'Google ও Facebook দিয়ে দ্রুত লগইন' : 'Quick Google & Facebook sign-in'}</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isBn ? 'ফোন নম্বরে সরাসরি SMS OTP যাচাই' : 'SMS OTP verification for phone numbers'}</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isBn ? 'ইমেইল ভেরিফিকেশন ও নিরাপদ পাসওয়ার্ড রিসেট' : 'Email verification & password reset'}</span>
            </li>
          </ul>
        </div>

        {/* Right Auth Form Column */}
        <div className="lg:col-span-7 p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-md">
          {/* Login / Signup Tabs */}
          {mode !== 'forgot' ? (
            <div className="grid grid-cols-2 p-1 rounded-full bg-light-surface-container-low border border-light-outline-variant">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setConfirmationResult(null);
                  clearFeedback();
                }}
                className={`py-2 rounded-full font-label text-label-md transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {isBn ? 'লগইন' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setConfirmationResult(null);
                  clearFeedback();
                }}
                className={`py-2 rounded-full font-label text-label-md transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {isBn ? 'নতুন একাউন্ট' : 'Sign Up'}
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-lg text-light-on-surface">
                {isBn ? 'পাসওয়ার্ড রিসেট করুন' : 'Reset Your Password'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  clearFeedback();
                }}
                className="font-label text-label-sm text-light-primary hover:underline cursor-pointer"
              >
                {isBn ? 'লগইনে ফিরে যান' : 'Back to Login'}
              </button>
            </div>
          )}

          {/* Social Sign-in Buttons */}
          {mode !== 'forgot' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSocialSignIn('google')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary font-label text-label-md text-light-on-surface disabled:opacity-60 cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  <span>{isBn ? 'Google দিয়ে চালিয়ে যান' : 'Continue with Google'}</span>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSocialSignIn('facebook')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary font-label text-label-md text-light-on-surface disabled:opacity-60 cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="#1877F2" aria-hidden="true">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                  <span>{isBn ? 'Facebook দিয়ে চালিয়ে যান' : 'Continue with Facebook'}</span>
                </button>
              </div>

              <div className="flex items-center gap-3 text-light-on-surface-variant">
                <span className="h-px flex-1 bg-light-outline-variant" />
                <span className="font-label text-label-sm">
                  {isBn ? 'অথবা' : 'OR'}
                </span>
                <span className="h-px flex-1 bg-light-outline-variant" />
              </div>

              {/* Email vs Phone OTP Switch */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMethod('email');
                    setConfirmationResult(null);
                    clearFeedback();
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border font-label text-label-sm cursor-pointer ${
                    method === 'email'
                      ? 'bg-light-primary/8 border-light-primary text-light-primary'
                      : 'border-light-outline-variant text-light-on-surface-variant'
                  }`}
                >
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  <span>{isBn ? 'ইমেইল' : 'Email'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMethod('phone');
                    clearFeedback();
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border font-label text-label-sm cursor-pointer ${
                    method === 'phone'
                      ? 'bg-light-primary/8 border-light-primary text-light-primary'
                      : 'border-light-outline-variant text-light-on-surface-variant'
                  }`}
                >
                  <Phone className="w-4 h-4" aria-hidden="true" />
                  <span>{isBn ? 'ফোন নম্বর (OTP)' : 'Phone (OTP)'}</span>
                </button>
              </div>
            </>
          )}

          {/* Error / Info Alerts */}
          {errorMsg && (
            <p
              role="alert"
              className="rounded-lg bg-light-error-container/50 border border-light-error/30 px-3.5 py-2.5 font-body text-body-sm text-light-on-error-container"
            >
              {errorMsg}
            </p>
          )}
          {infoMsg && (
            <p
              role="status"
              className="rounded-lg bg-light-primary/10 border border-light-primary/30 px-3.5 py-2.5 font-body text-body-sm text-light-primary"
            >
              {infoMsg}
            </p>
          )}

          {/* Email Form (Login / Signup / Forgot Password) */}
          {(mode === 'forgot' || method === 'email') && (
            <form onSubmit={handleEmailSubmit} className="flex flex-col gap-gutter-sm">
              {mode === 'signup' && (
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    {isBn ? 'আপনার পূর্ণ নাম' : 'Full Name'}
                  </span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={isBn ? 'যেমন: রাফি আহমেদ' : 'e.g., Rafi Ahmed'}
                    className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md focus:outline-none focus:border-light-primary"
                  />
                </label>
              )}

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  {isBn ? 'ইমেইল ঠিকানা' : 'Email Address'}
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md focus:outline-none focus:border-light-primary"
                />
              </label>

              {mode !== 'forgot' && (
                <label className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {isBn ? 'পাসওয়ার্ড' : 'Password'}
                    </span>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          clearFeedback();
                        }}
                        className="font-label text-label-sm text-light-primary hover:underline cursor-pointer"
                      >
                        {isBn ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?'}
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md focus:outline-none focus:border-light-primary"
                  />
                </label>
              )}

              {mode === 'signup' && (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {isBn ? 'পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm Password'}
                    </span>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••"
                      className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md focus:outline-none focus:border-light-primary"
                    />
                  </label>
                  <p className="font-body text-[12px] text-light-on-surface-variant">
                    {isBn
                      ? 'সাইনআপের পর আপনার ইমেইলে একটি ভেরিফিকেশন লিংক পাঠানো হবে। যাচাই সম্পন্ন করে একাউন্ট নিরাপদ রাখুন।'
                      : 'After signing up, a verification link will be sent to your email address.'}
                  </p>
                </>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full mt-1 py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60 cursor-pointer"
              >
                {busy
                  ? isBn
                    ? 'অপেক্ষা করুন...'
                    : 'Please wait...'
                  : mode === 'forgot'
                    ? isBn
                      ? 'রিসেট লিংক পাঠান'
                      : 'Send Reset Link'
                    : mode === 'signup'
                      ? isBn
                        ? 'একাউন্ট তৈরি করুন'
                        : 'Create Account'
                      : isBn
                        ? 'লগইন করুন'
                        : 'Sign In'}
              </button>
            </form>
          )}

          {/* Phone OTP Form */}
          {mode !== 'forgot' && method === 'phone' && (
            <div className="flex flex-col gap-gutter-sm">
              {!confirmationResult ? (
                <form onSubmit={handleSendPhoneOtp} className="flex flex-col gap-gutter-sm">
                  {mode === 'signup' && (
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        {isBn ? 'আপনার পূর্ণ নাম' : 'Full Name'}
                      </span>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={isBn ? 'যেমন: রাফি আহমেদ' : 'e.g., Rafi Ahmed'}
                        className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md focus:outline-none focus:border-light-primary"
                      />
                    </label>
                  )}

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {isBn ? 'মোবাইল নম্বর (বাংলাদেশ বা আন্তর্জাতিক)' : 'Mobile Number'}
                    </span>
                    <input
                      type="tel"
                      required
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="01711-004820"
                      className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3.5 py-2.5 font-mono text-body-md focus:outline-none focus:border-light-primary"
                    />
                  </label>

                  {/* Firebase reCAPTCHA widget mount point */}
                  <div id="recaptcha-container" className="my-1 overflow-x-auto" />

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60 cursor-pointer"
                  >
                    {busy
                      ? isBn
                        ? 'ওটিপি পাঠানো হচ্ছে...'
                        : 'Sending OTP...'
                      : isBn
                        ? 'ওটিপি (OTP) পাঠান'
                        : 'Send OTP Code'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyPhoneOtp} className="flex flex-col gap-gutter-sm">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {isBn ? '৬ সংখ্যার ওটিপি কোড লিখুন' : 'Enter 6-Digit OTP Code'}
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-4 py-3 font-mono text-headline-sm tracking-[0.35em] text-center focus:outline-none focus:border-light-primary"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60 cursor-pointer"
                  >
                    {busy
                      ? isBn
                        ? 'যাচাই হচ্ছে...'
                        : 'Verifying...'
                      : isBn
                        ? 'ওটিপি যাচাই করে এগিয়ে যান'
                        : 'Verify OTP & Continue'}
                  </button>
                  <button
                    type="button"
                    disabled={busy || resendCooldown > 0}
                    onClick={() => {
                      setConfirmationResult(null);
                      setOtpCode('');
                      clearFeedback();
                    }}
                    className="font-label text-label-sm text-light-primary hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    {resendCooldown > 0
                      ? isBn
                        ? `নতুন ওটিপি পাঠান (${formatNum(resendCooldown, lang)} সে. পর)`
                        : `Resend OTP in ${resendCooldown}s`
                      : isBn
                        ? 'নম্বর পরিবর্তন / পুনরায় ওটিপি পাঠান'
                        : 'Change number / Resend OTP'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
};
