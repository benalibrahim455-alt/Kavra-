import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { KavraLogo } from './KavraLogo.tsx';
import type { PlanName, SafeUser } from '../types/kavra.ts';

interface AuthPortalProps {
  initialMode?: 'hotel' | 'super_admin' | 'register';
  onBack: () => void;
  onAuthenticated: (token: string, user: SafeUser) => void;
}

interface BootstrapStatus {
  demoAdminClaimed: boolean;
  superAdminClaimed: boolean;
  demoEmail: string;
  superAdminEmail: string;
}

export function AuthPortal({
  initialMode = 'hotel',
  onBack,
  onAuthenticated,
}: AuthPortalProps) {
  const [mode, setMode] = useState<'hotel' | 'super_admin' | 'register' | 'forgot'>(initialMode);
  const [bootstrap, setBootstrap] = useState<BootstrapStatus>({
    demoAdminClaimed: false,
    superAdminClaimed: false,
    demoEmail: 'concierge@royalpalace.ma',
    superAdminEmail: 'admin@kavra.io',
  });

  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Claim fields
  const [claimPassword, setClaimPassword] = useState('');

  // Register fields
  const [hotelName, setHotelName] = useState('');
  const [location, setLocation] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPlan, setRegPlan] = useState<PlanName>('Professional');

  // Forgot password
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotResult, setForgotResult] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    fetch('/api/auth/bootstrap-status')
      .then((r) => r.json())
      .then((data) => {
        if (data && typeof data.demoAdminClaimed === 'boolean') {
          setBootstrap(data);
          if (initialMode === 'super_admin') {
            setEmail(data.superAdminEmail);
          } else {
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
        setErrorMsg(data.error || 'Could not claim demo account.');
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
    <div className="min-h-screen bg-[#F7F6FA] flex flex-col justify-between p-6">
      <div className="max-w-7xl w-full mx-auto flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#202027]/75 hover:text-[#101014] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to KAVRA
        </button>
        <KavraLogo />
      </div>

      <div className="max-w-md w-full mx-auto my-8 space-y-5">
        {/* Role Switcher */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white border border-[#E7E4F0]">
          <button
            type="button"
            onClick={() => {
              setMode('hotel');
              setErrorMsg('');
              setEmail(bootstrap.demoEmail);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'hotel' || mode === 'forgot'
                ? 'bg-[#101014] text-white'
                : 'text-[#202027]/70 hover:text-[#101014]'
            }`}
          >
            Hotel Login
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
            Create Hotel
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
            Super Admin
          </button>
        </div>

        <div className="rounded-3xl bg-white border border-[#E7E4F0] p-7 space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {/* HOTEL ADMIN LOGIN OR FIRST-RUN DEMO CLAIM */}
          {mode === 'hotel' && (
            <>
              <div className="space-y-1">
                <h1 className="text-xl font-semibold text-[#101014]">Hotel Admin Portal</h1>
                <p className="text-xs text-[#202027]/65">
                  Sign in to manage your property guide, Wi-Fi credentials, rooms, and guest requests.
                </p>
              </div>

              {!bootstrap.demoAdminClaimed && (
                <form
                  onSubmit={handleClaimDemo}
                  className="p-4 rounded-2xl bg-[#F7F6FA] border border-[#E7E4F0] space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#7138D8]">
                    <KeyRound className="w-4 h-4" />
                    <span>First-Run Setup: Royal Palace Demo Hotel</span>
                  </div>
                  <p className="text-xs text-[#202027]/75 leading-relaxed">
                    Choose a password for <span className="font-mono">{bootstrap.demoEmail}</span>{' '}
                    to unlock the Royal Palace Hotel demo dashboard.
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
                    {loading ? 'Setting up...' : 'Claim Demo Hotel & Sign In'}
                  </button>
                </form>
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                    Hotel Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="concierge@royalpalace.ma"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-[#202027]/75">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setForgotEmail(email);
                        setErrorMsg('');
                      }}
                      className="text-xs font-medium text-[#7138D8] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl text-sm font-semibold bg-[#101014] text-white hover:bg-[#7138D8] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {loading ? 'Signing in...' : 'Sign In to Dashboard'}
                </button>
              </form>
            </>
          )}

          {/* FORGOT PASSWORD */}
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
                  Account Email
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

          {/* REGISTER NEW HOTEL WORKSPACE */}
          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="space-y-1">
                <h1 className="text-xl font-semibold text-[#101014]">Create Hotel Workspace</h1>
                <p className="text-xs text-[#202027]/65">
                  Launch a dedicated public QR guide and private management dashboard in seconds.
                </p>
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
                    placeholder="Your full name"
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
                {loading ? 'Provisioning Workspace...' : 'Create Hotel Account'}
              </button>
            </form>
          )}

          {/* KAVRA SUPER ADMIN */}
          {mode === 'super_admin' && (
            <>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#7138D8]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Restricted Platform Console</span>
                </div>
                <h1 className="text-xl font-semibold text-[#101014]">KAVRA Super Admin</h1>
                <p className="text-xs text-[#202027]/65">
                  Platform-wide tenant management, subscription plans, and hotel inquiries.
                </p>
              </div>

              {!bootstrap.superAdminClaimed ? (
                <form
                  onSubmit={handleClaimSuperAdmin}
                  className="p-4 rounded-2xl bg-[#F7F6FA] border border-[#E7E4F0] space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#101014]">
                    <Lock className="w-4 h-4 text-[#7138D8]" />
                    <span>First-Run Super Admin Setup</span>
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
                    {loading ? 'Securing Console...' : 'Set Super Admin Password'}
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
                      Password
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
                    {loading ? 'Verifying...' : 'Sign In as Super Admin'}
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
