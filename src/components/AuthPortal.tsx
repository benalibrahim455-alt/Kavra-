import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { KavraLogo } from './KavraLogo.tsx';
import type { LanguageCode, PlanName, SafeUser } from '../types/kavra.ts';

interface AuthPortalProps {
  initialMode?: 'hotel' | 'super_admin' | 'register';
  lang?: LanguageCode;
  onBack: () => void;
  onAuthenticated: (token: string, user: SafeUser) => void;
}

interface BootstrapStatus {
  demoAdminClaimed: boolean;
  superAdminClaimed: boolean;
  demoEmail: string;
  superAdminEmail: string;
}

const AUTH_COPY: Record<
  LanguageCode,
  {
    back: string;
    hotelTab: string;
    createTab: string;
    superTab: string;
    hotelTitle: string;
    hotelSub: string;
    demoClaimTitle: string;
    demoClaimDesc: string;
    claimBtn: string;
    alreadyRegistered: string;
    emailLabel: string;
    passwordLabel: string;
    forgotLink: string;
    signInBtn: string;
    createTitle: string;
    createSub: string;
    createBtn: string;
    superTitle: string;
    superSub: string;
    superClaimTitle: string;
    superClaimBtn: string;
  }
> = {
  en: {
    back: 'Back to KAVRA',
    hotelTab: 'Hotel Login',
    createTab: 'Create Hotel',
    superTab: 'Super Admin',
    hotelTitle: 'Hotel Admin Portal',
    hotelSub: 'Sign in to manage your property guide, Wi-Fi credentials, rooms, and guest requests.',
    demoClaimTitle: 'Activate Royal Palace Hotel Demo',
    demoClaimDesc: 'Set a password for the demo administrator account below to enter the dashboard right away:',
    claimBtn: 'Activate Demo & Enter Dashboard',
    alreadyRegistered: 'Or sign in with another hotel account',
    emailLabel: 'Hotel Email',
    passwordLabel: 'Password',
    forgotLink: 'Forgot password?',
    signInBtn: 'Sign In to Dashboard',
    createTitle: 'Create Hotel Workspace',
    createSub: 'Launch a dedicated public QR guide and private management dashboard in seconds.',
    createBtn: 'Create Hotel Account',
    superTitle: 'KAVRA Super Admin',
    superSub: 'Platform-wide tenant management, subscription plans, and hotel inquiries.',
    superClaimTitle: 'First-Run Super Admin Setup',
    superClaimBtn: 'Set Password & Enter Console',
  },
  fr: {
    back: 'Retour à KAVRA',
    hotelTab: 'Connexion Hôtel',
    createTab: 'Créer un Hôtel',
    superTab: 'Super Admin',
    hotelTitle: 'Portail Administrateur Hôtel',
    hotelSub: 'Connectez-vous pour gérer votre guide, le Wi-Fi, les chambres et les demandes clients.',
    demoClaimTitle: 'Activer la Démo Royal Palace Hotel',
    demoClaimDesc: 'Définissez un mot de passe pour le compte administrateur démo afin d’accéder au tableau de bord :',
    claimBtn: 'Activer & Ouvrir le Tableau de Bord',
    alreadyRegistered: 'Ou connectez-vous avec un autre compte hôtel',
    emailLabel: 'E-mail de l’Hôtel',
    passwordLabel: 'Mot de passe',
    forgotLink: 'Mot de passe oublié ?',
    signInBtn: 'Se Connecter',
    createTitle: 'Créer un Espace Hôtel',
    createSub: 'Lancez votre guide QR public et votre console de gestion privée en quelques secondes.',
    createBtn: 'Créer le Compte Hôtel',
    superTitle: 'KAVRA Super Admin',
    superSub: 'Gestion multi-hôtels, offres tarifaires et demandes entrantes.',
    superClaimTitle: 'Configuration Initiale Super Admin',
    superClaimBtn: 'Définir le Mot de Passe',
  },
  ar: {
    back: 'العودة إلى KAVRA',
    hotelTab: 'دخول الفندق',
    createTab: 'إنشاء فندق',
    superTab: 'الإدارة العليا',
    hotelTitle: 'بوابة إدارة الفندق',
    hotelSub: 'سجّل الدخول لإدارة دليل الفندق الرقمي، شبكة الواي فاي، الغرف وطلبات الضيوف.',
    demoClaimTitle: 'تفعيل حساب فندق القصر الملكي التجريبي',
    demoClaimDesc: 'اختر كلمة مرور لحساب مدير الفندق التجريبي للدخول مباشرة إلى لوحة التحكم:',
    claimBtn: 'تفعيل الدخول للوحة التحكم',
    alreadyRegistered: 'أو سجل الدخول بحساب فندق آخر',
    emailLabel: 'البريد الإلكتروني للفندق',
    passwordLabel: 'كلمة المرور',
    forgotLink: 'نسيت كلمة المرور؟',
    signInBtn: 'تسجيل الدخول',
    createTitle: 'إنشاء مساحة عمل لفندق جديد',
    createSub: 'أنشئ دليلاً رقمياً برمز QR ولوحة تحكم خاصة بفندقك في ثوانٍ.',
    createBtn: 'إنشاء حساب الفندق',
    superTitle: 'لوحة الإدارة العليا KAVRA',
    superSub: 'إدارة الفنادق المشتركة، خطط الأسعار وطلبات الانضمام.',
    superClaimTitle: 'إعداد كلمة مرور الإدارة العليا لأول مرة',
    superClaimBtn: 'حفظ كلمة المرور والدخول',
  },
};

export function AuthPortal({
  initialMode = 'hotel',
  lang = 'en',
  onBack,
  onAuthenticated,
}: AuthPortalProps) {
  const [mode, setMode] = useState<'hotel' | 'super_admin' | 'register' | 'forgot'>(initialMode);
  const [showExistingLogin, setShowExistingLogin] = useState(false);
  const [bootstrap, setBootstrap] = useState<BootstrapStatus>({
    demoAdminClaimed: false,
    superAdminClaimed: false,
    demoEmail: 'concierge@royalpalace.ma',
    superAdminEmail: 'admin@kavra.io',
  });

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [claimPassword, setClaimPassword] = useState('');

  const [hotelName, setHotelName] = useState('');
  const [location, setLocation] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPlan, setRegPlan] = useState<PlanName>('Professional');

  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotResult, setForgotResult] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const copy = AUTH_COPY[lang];
  const isRtl = lang === 'ar';

  useEffect(() => {
    fetch('/api/auth/bootstrap-status')
      .then((r) => r.json())
      .then((data) => {
        if (data && typeof data.demoAdminClaimed === 'boolean') {
          setBootstrap(data);
          if (initialMode === 'super_admin') {
            setEmail(data.superAdminEmail);
          } else if (data.demoAdminClaimed) {
            setEmail(data.demoEmail);
          }
        }
      })
      .catch(() => {});
  }, [initialMode]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const targetEmail =
        mode === 'super_admin' ? email || bootstrap.superAdminEmail : email;
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Sign in failed.');
      } else {
        if (mode === 'super_admin' && data.user.role !== 'super_admin') {
          setErrorMsg('This account does not have Super Admin privileges.');
          return;
        }
        onAuthenticated(data.token, data.user);
      }
    } catch {
      setErrorMsg('Network error during sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimDemo = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/claim-demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: claimPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not activate demo account.');
      } else {
        onAuthenticated(data.token, data.user);
      }
    } catch {
      setErrorMsg('Network error.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimSuperAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/claim-superadmin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: claimPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not initialize Super Admin.');
      } else {
        onAuthenticated(data.token, data.user);
      }
    } catch {
      setErrorMsg('Network error.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register-hotel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hotelName,
          location,
          ownerName,
          email: regEmail,
          password: regPassword,
          plan: regPlan,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Registration failed.');
      } else {
        onAuthenticated(data.token, data.user);
      }
    } catch {
      setErrorMsg('Network error.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setForgotResult('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not process request.');
      } else {
        setForgotResult(data.message);
      }
    } catch {
      setErrorMsg('Network error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="min-h-screen bg-[#F7F6FA] flex flex-col justify-between p-6">
      <div className="max-w-7xl w-full mx-auto flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#202027]/75 hover:text-[#101014] cursor-pointer"
        >
          <ArrowLeft className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
          {copy.back}
        </button>
        <KavraLogo />
      </div>

      <div className="max-w-md w-full mx-auto my-8 space-y-5">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white border border-[#E7E4F0]">
          <button
            type="button"
            onClick={() => {
              setMode('hotel');
              setErrorMsg('');
              if (bootstrap.demoAdminClaimed) setEmail(bootstrap.demoEmail);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'hotel' || mode === 'forgot'
                ? 'bg-[#101014] text-white'
                : 'text-[#202027]/70 hover:text-[#101014]'
            }`}
          >
            {copy.hotelTab}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg('');
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-[#7138D8] text-white'
                : 'text-[#202027]/70 hover:text-[#101014]'
            }`}
          >
            {copy.createTab}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('super_admin');
              setErrorMsg('');
              setEmail(bootstrap.superAdminEmail);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'super_admin'
                ? 'bg-[#101014] text-white'
                : 'text-[#202027]/70 hover:text-[#101014]'
            }`}
          >
            {copy.superTab}
          </button>
        </div>

        <div className="rounded-3xl bg-white border border-[#E7E4F0] p-7 space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {mode === 'hotel' && (
            <>
              <div className="space-y-1">
                <h1 className="text-xl font-semibold text-[#101014]">{copy.hotelTitle}</h1>
                <p className="text-xs text-[#202027]/65">{copy.hotelSub}</p>
              </div>

              {!bootstrap.demoAdminClaimed && (
                <form
                  onSubmit={handleClaimDemo}
                  className="p-4 rounded-2xl bg-[#F7F6FA] border border-[#E7E4F0] space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#7138D8]">
                    <KeyRound className="w-4 h-4 shrink-0" />
                    <span>{copy.demoClaimTitle}</span>
                  </div>
                  <p className="text-xs text-[#202027]/75 leading-relaxed">
                    {copy.demoClaimDesc}{' '}
                    <span className="font-mono font-medium">{bootstrap.demoEmail}</span>
                  </p>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={claimPassword}
                    onChange={(e) => setClaimPassword(e.target.value)}
                    placeholder="Choose password (6+ characters)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-xl text-xs font-semibold bg-[#7138D8] text-white hover:bg-[#5E2BC0] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {loading ? '...' : copy.claimBtn}
                  </button>
                </form>
              )}

              {!bootstrap.demoAdminClaimed && !showExistingLogin ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowExistingLogin(true);
                    setEmail('');
                  }}
                  className="w-full text-center text-xs font-medium text-[#7138D8] hover:underline cursor-pointer"
                >
                  {copy.alreadyRegistered}
                </button>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                      {copy.emailLabel}
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@hotel.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-[#202027]/75">
                        {copy.passwordLabel}
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setForgotEmail(email);
                          setErrorMsg('');
                        }}
                        className="text-xs font-medium text-[#7138D8] hover:underline cursor-pointer"
                      >
                        {copy.forgotLink}
                      </button>
                    </div>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl text-sm font-semibold bg-[#101014] text-white hover:bg-[#7138D8] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {loading ? '...' : copy.signInBtn}
                  </button>
                </form>
              )}
            </>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div className="space-y-1">
                <h1 className="text-xl font-semibold text-[#101014]">Reset Password</h1>
                <p className="text-xs text-[#202027]/65">
                  Enter your hotel administrator email to request password recovery.
                </p>
              </div>
              {forgotResult && (
                <div className="p-3.5 rounded-xl bg-[#F7F6FA] border border-[#E7E4F0] text-xs text-[#202027] leading-relaxed">
                  {forgotResult}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                  {copy.emailLabel}
                </label>
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl text-sm font-semibold bg-[#101014] text-white hover:bg-[#7138D8] transition-colors cursor-pointer"
              >
                Request Reset
              </button>
              <button
                type="button"
                onClick={() => setMode('hotel')}
                className="w-full text-xs font-medium text-[#7138D8] hover:underline cursor-pointer"
              >
                Back to sign in
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="space-y-1">
                <h1 className="text-xl font-semibold text-[#101014]">{copy.createTitle}</h1>
                <p className="text-xs text-[#202027]/65">{copy.createSub}</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Hotel Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={hotelName}
                    onChange={(e) => setHotelName(e.target.value)}
                    placeholder="e.g. Dar Zellige"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    City & Country *
                  </label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Marrakech, Morocco"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Owner / Manager *
                  </label>
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Demo Plan
                  </label>
                  <select
                    value={regPlan}
                    onChange={(e) => setRegPlan(e.target.value as PlanName)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm bg-white focus:outline-none focus:border-[#7138D8]"
                  >
                    <option value="Starter">Starter</option>
                    <option value="Professional">Professional</option>
                    <option value="Premium">Premium</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                  Admin Email *
                </label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="owner@property.com"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                  Password (6+ chars) *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl text-sm font-semibold bg-[#7138D8] text-white hover:bg-[#5E2BC0] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {loading ? '...' : copy.createBtn}
              </button>
            </form>
          )}

          {mode === 'super_admin' && (
            <>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#7138D8]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Restricted Platform Console</span>
                </div>
                <h1 className="text-xl font-semibold text-[#101014]">{copy.superTitle}</h1>
                <p className="text-xs text-[#202027]/65">{copy.superSub}</p>
              </div>

              {!bootstrap.superAdminClaimed ? (
                <form
                  onSubmit={handleClaimSuperAdmin}
                  className="p-4 rounded-2xl bg-[#F7F6FA] border border-[#E7E4F0] space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#101014]">
                    <Lock className="w-4 h-4 text-[#7138D8]" />
                    <span>{copy.superClaimTitle}</span>
                  </div>
                  <p className="text-xs text-[#202027]/75 leading-relaxed">
                    Set the password for <span className="font-mono">{bootstrap.superAdminEmail}</span>{' '}
                    to secure and enter the KAVRA Super Admin console.
                  </p>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={claimPassword}
                    onChange={(e) => setClaimPassword(e.target.value)}
                    placeholder="Choose password (8+ characters)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-xl text-xs font-semibold bg-[#101014] text-white hover:bg-[#7138D8] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {loading ? '...' : copy.superClaimBtn}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                      Super Admin Email
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                      {copy.passwordLabel}
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl text-sm font-semibold bg-[#101014] text-white hover:bg-[#7138D8] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {loading ? '...' : 'Sign In as Super Admin'}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>

      <div className="text-center text-xs text-[#202027]/50">
        KAVRA Smart Hospitality · Isolated Multi-Tenant Security
      </div>
    </div>
  );
}
