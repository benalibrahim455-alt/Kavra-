import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Building2,
  CreditCard,
  ExternalLink,
  Inbox,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { KavraLogo } from './KavraLogo.tsx';
import type { ContactInquiry, Hotel, PlanName, PricingPlan, SafeUser } from '../types/kavra.ts';

interface SuperAdminDashboardProps {
  token: string;
  user: SafeUser;
  onLogout: () => void;
  onPreviewHotel: (slug: string) => void;
}

interface SuperAdminHotelRow extends Hotel {
  requestCount: number;
  roomCount: number;
  adminEmail: string;
}

interface OverviewResponse {
  stats: {
    totalHotels: number;
    activeHotels: number;
    suspendedHotels: number;
    totalRequests: number;
    totalRooms: number;
    totalFeedback: number;
    openInquiries: number;
  };
  hotels: SuperAdminHotelRow[];
  hotelAdmins: SafeUser[];
  plans: PricingPlan[];
  inquiries: ContactInquiry[];
}

export function SuperAdminDashboard({
  token,
  user,
  onLogout,
  onPreviewHotel,
}: SuperAdminDashboardProps) {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [tab, setTab] = useState<'hotels' | 'plans' | 'inquiries' | 'admins'>('hotels');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Create Hotel form
  const [showCreateHotel, setShowCreateHotel] = useState(false);
  const [newName, setNewName] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newPlan, setNewPlan] = useState<PlanName>('Professional');

  // Password reset state per admin
  const [resetPasswords, setResetPasswords] = useState<Record<string, string>>({});

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    }),
    [token],
  );

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/super-admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load platform overview');
      setData(json);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  const handleCreateHotel = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const res = await fetch('/api/super-admin/hotels', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name: newName,
          location: newLocation,
          adminName: newAdminName,
          adminEmail: newAdminEmail,
          adminPassword: newAdminPassword,
          plan: newPlan,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not create hotel');
      setShowCreateHotel(false);
      setNewName('');
      setNewLocation('');
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      flashNotice(`Created property "${json.hotel.name}" and admin account.`);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Create failed');
    }
  };

  const handleUpdateHotel = async (
    hotelId: string,
    patch: { status?: 'active' | 'suspended'; plan?: PlanName },
  ) => {
    try {
      const res = await fetch(`/api/super-admin/hotels/${hotelId}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('Update failed');
      flashNotice('Hotel account updated.');
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleUpdatePlan = async (plan: PricingPlan) => {
    try {
      const res = await fetch(`/api/super-admin/plans/${plan.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          monthlyPrice: plan.monthlyPrice,
          audience: plan.audience,
          description: plan.description,
          highlighted: plan.highlighted,
        }),
      });
      if (!res.ok) throw new Error('Plan update failed');
      flashNotice(`${plan.name} plan updated on the live website.`);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Plan update failed');
    }
  };

  const handleInquiryStatus = async (inquiryId: string, status: ContactInquiry['status']) => {
    try {
      const res = await fetch(`/api/super-admin/inquiries/${inquiryId}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Failed to update inquiry');
      flashNotice('Inquiry status saved.');
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update inquiry');
    }
  };

  const handleResetAdminPassword = async (userId: string) => {
    const pw = resetPasswords[userId] || '';
    if (pw.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    try {
      const res = await fetch(`/api/super-admin/admins/${userId}/reset-password`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ password: pw }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Reset failed');
      setResetPasswords((prev) => ({ ...prev, [userId]: '' }));
      flashNotice('Hotel administrator password updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Reset failed');
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6FA] text-[#202027]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#101014] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <KavraLogo inverted />
            <span className="text-xs text-[#B99AFF] font-medium">Super Admin Console</span>
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden sm:inline text-xs text-white/70">{user.email}</span>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {notice && (
          <div className="p-4 rounded-xl bg-[#7138D8]/10 border border-[#7138D8]/30 text-sm text-[#101014]">
            {notice}
          </div>
        )}
        {errorMsg && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        {/* Platform KPIs */}
        {data && (
          <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="rounded-2xl bg-white border border-[#E7E4F0] p-5">
              <div className="text-xs text-[#202027]/60">Registered Hotels</div>
              <div className="mt-1 text-2xl font-semibold text-[#101014] tabular-nums">
                {data.stats.totalHotels}
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-[#E7E4F0] p-5">
              <div className="text-xs text-[#202027]/60">Active Properties</div>
              <div className="mt-1 text-2xl font-semibold text-emerald-700 tabular-nums">
                {data.stats.activeHotels}
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-[#E7E4F0] p-5">
              <div className="text-xs text-[#202027]/60">Suspended</div>
              <div className="mt-1 text-2xl font-semibold text-[#101014] tabular-nums">
                {data.stats.suspendedHotels}
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-[#E7E4F0] p-5">
              <div className="text-xs text-[#202027]/60">Total Guest Requests</div>
              <div className="mt-1 text-2xl font-semibold text-[#7138D8] tabular-nums">
                {data.stats.totalRequests}
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-[#E7E4F0] p-5">
              <div className="text-xs text-[#202027]/60">Open Inquiries</div>
              <div className="mt-1 text-2xl font-semibold text-[#101014] tabular-nums">
                {data.stats.openInquiries}
              </div>
            </div>
          </section>
        )}

        {/* Section Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-[#E7E4F0]">
            {[
              { id: 'hotels', label: 'Hotels & Subscriptions', icon: Building2 },
              { id: 'plans', label: 'Pricing Plans', icon: CreditCard },
              { id: 'inquiries', label: 'Support Inquiries', icon: Inbox },
              { id: 'admins', label: 'Hotel Admins', icon: ShieldCheck },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    tab === item.id
                      ? 'bg-[#101014] text-white'
                      : 'text-[#202027]/70 hover:text-[#101014]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-[#E7E4F0] hover:border-[#7138D8] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {loading && !data ? (
          <div className="rounded-2xl bg-white border border-[#E7E4F0] p-12 text-center text-sm text-[#202027]/60">
            Loading platform metrics...
          </div>
        ) : null}

        {/* HOTELS TAB */}
        {data && tab === 'hotels' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#101014]">Registered Hotel Accounts</h2>
              <button
                type="button"
                onClick={() => setShowCreateHotel((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#7138D8] text-white hover:bg-[#5E2BC0] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Create Hotel Account
              </button>
            </div>

            {showCreateHotel && (
              <form
                onSubmit={handleCreateHotel}
                className="rounded-2xl bg-white border border-[#E7E4F0] p-6 grid sm:grid-cols-3 gap-4"
              >
                <input
                  type="text"
                  required
                  placeholder="Hotel Name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="City, Country"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm"
                />
                <select
                  value={newPlan}
                  onChange={(e) => setNewPlan(e.target.value as PlanName)}
                  className="px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm bg-white"
                >
                  <option value="Starter">Starter</option>
                  <option value="Professional">Professional</option>
                  <option value="Premium">Premium</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder="Admin Name"
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm"
                />
                <input
                  type="email"
                  required
                  placeholder="Admin Email"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Initial Password (6+ chars)"
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm"
                />
                <div className="sm:col-span-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateHotel(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#E2DFEC] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#101014] text-white hover:bg-[#7138D8] cursor-pointer"
                  >
                    Provision Hotel
                  </button>
                </div>
              </form>
            )}

            <div className="rounded-2xl bg-white border border-[#E7E4F0] overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#ECE9F4] text-xs text-[#202027]/60">
                    <th className="py-3.5 px-5 font-medium">Property</th>
                    <th className="py-3.5 px-4 font-medium">Admin Email</th>
                    <th className="py-3.5 px-4 font-medium">Plan</th>
                    <th className="py-3.5 px-4 font-medium text-right">Rooms</th>
                    <th className="py-3.5 px-4 font-medium text-right">Requests</th>
                    <th className="py-3.5 px-4 font-medium">Status</th>
                    <th className="py-3.5 px-5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE9F4]">
                  {data.hotels.map((hotel) => (
                    <tr key={hotel.id} className="hover:bg-[#F7F6FA]/60">
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-[#101014]">{hotel.name}</div>
                        <div className="text-xs text-[#202027]/60">
                          {hotel.location} · <span className="font-mono">/hotel/{hotel.slug}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono">{hotel.adminEmail}</td>
                      <td className="py-3.5 px-4">
                        <select
                          value={hotel.plan}
                          onChange={(e) =>
                            handleUpdateHotel(hotel.id, { plan: e.target.value as PlanName })
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-[#E2DFEC] text-xs bg-white"
                        >
                          <option value="Starter">Starter</option>
                          <option value="Professional">Professional</option>
                          <option value="Premium">Premium</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                        {hotel.roomCount}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                        {hotel.requestCount}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold">
                        <span
                          className={
                            hotel.status === 'active' ? 'text-emerald-700' : 'text-red-600'
                          }
                        >
                          {hotel.status === 'active' ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onPreviewHotel(hotel.slug)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[#E2DFEC] hover:border-[#7138D8] cursor-pointer"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Guest Page
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateHotel(hotel.id, {
                              status: hotel.status === 'active' ? 'suspended' : 'active',
                            })
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                            hotel.status === 'active'
                              ? 'bg-red-50 text-red-700 hover:bg-red-100'
                              : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          }`}
                        >
                          {hotel.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* PRICING PLANS TAB */}
        {data && tab === 'plans' && (
          <section className="grid lg:grid-cols-3 gap-6">
            {data.plans.map((plan) => (
              <div
                key={plan.id}
                className="rounded-2xl bg-white border border-[#E7E4F0] p-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-[#101014]">{plan.name}</h3>
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={plan.highlighted}
                      onChange={(e) => {
                        const updated = data.plans.map((p) =>
                          p.id === plan.id ? { ...p, highlighted: e.target.checked } : p,
                        );
                        setData({ ...data, plans: updated });
                      }}
                    />
                    Featured
                  </label>
                </div>
                <div>
                  <label className="block text-xs text-[#202027]/65 mb-1">
                    Monthly Demo Price (USD)
                  </label>
                  <input
                    type="number"
                    value={plan.monthlyPrice}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      const updated = data.plans.map((p) =>
                        p.id === plan.id ? { ...p, monthlyPrice: val } : p,
                      );
                      setData({ ...data, plans: updated });
                    }}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#202027]/65 mb-1">Target Audience</label>
                  <input
                    type="text"
                    value={plan.audience}
                    onChange={(e) => {
                      const updated = data.plans.map((p) =>
                        p.id === plan.id ? { ...p, audience: e.target.value } : p,
                      );
                      setData({ ...data, plans: updated });
                    }}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#202027]/65 mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={plan.description}
                    onChange={(e) => {
                      const updated = data.plans.map((p) =>
                        p.id === plan.id ? { ...p, description: e.target.value } : p,
                      );
                      setData({ ...data, plans: updated });
                    }}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleUpdatePlan(plan)}
                  className="w-full py-2.5 rounded-xl text-xs font-semibold bg-[#101014] text-white hover:bg-[#7138D8] transition-colors cursor-pointer"
                >
                  Save {plan.name} Plan
                </button>
              </div>
            ))}
          </section>
        )}

        {/* INQUIRIES TAB */}
        {data && tab === 'inquiries' && (
          <section className="rounded-2xl bg-white border border-[#E7E4F0] overflow-x-auto">
            {data.inquiries.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#202027]/60">
                No hospitality inquiries submitted yet.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#ECE9F4] text-xs text-[#202027]/60">
                    <th className="py-3.5 px-5 font-medium">Hotel & Contact</th>
                    <th className="py-3.5 px-4 font-medium">Plan & Rooms</th>
                    <th className="py-3.5 px-4 font-medium">Message</th>
                    <th className="py-3.5 px-5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE9F4]">
                  {data.inquiries.map((inq) => (
                    <tr key={inq.id}>
                      <td className="py-4 px-5">
                        <div className="font-semibold text-[#101014]">{inq.hotelName}</div>
                        <div className="text-xs text-[#202027]/70">
                          {inq.contactName} · {inq.email}
                        </div>
                        {inq.phone && (
                          <div className="text-xs font-mono text-[#202027]/55">{inq.phone}</div>
                        )}
                      </td>
                      <td className="py-4 px-4 text-xs">
                        <div className="font-semibold text-[#7138D8]">{inq.planInterest}</div>
                        <div className="text-[#202027]/65">{inq.roomCount}</div>
                      </td>
                      <td className="py-4 px-4 text-xs text-[#202027]/80 max-w-md">
                        {inq.message || '—'}
                      </td>
                      <td className="py-4 px-5">
                        <select
                          value={inq.status}
                          onChange={(e) =>
                            handleInquiryStatus(
                              inq.id,
                              e.target.value as ContactInquiry['status'],
                            )
                          }
                          className="px-3 py-1.5 rounded-lg border border-[#E2DFEC] text-xs bg-white"
                        >
                          <option value="New">New</option>
                          <option value="Contacted">Contacted</option>
                          <option value="Onboarded">Onboarded</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}

        {/* HOTEL ADMINS TAB */}
        {data && tab === 'admins' && (
          <section className="rounded-2xl bg-white border border-[#E7E4F0] overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#ECE9F4] text-xs text-[#202027]/60">
                  <th className="py-3.5 px-5 font-medium">Administrator</th>
                  <th className="py-3.5 px-4 font-medium">Email</th>
                  <th className="py-3.5 px-4 font-medium">Property</th>
                  <th className="py-3.5 px-5 font-medium">Password Reset</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE9F4]">
                {data.hotelAdmins.map((admin) => {
                  const hotel = data.hotels.find((h) => h.id === admin.hotelId);
                  return (
                    <tr key={admin.id}>
                      <td className="py-3.5 px-5 font-medium text-[#101014]">{admin.name}</td>
                      <td className="py-3.5 px-4 font-mono text-xs">{admin.email}</td>
                      <td className="py-3.5 px-4 text-xs">{hotel?.name || admin.hotelId}</td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2 max-w-xs">
                          <input
                            type="password"
                            minLength={6}
                            placeholder="New password"
                            value={resetPasswords[admin.id] || ''}
                            onChange={(e) =>
                              setResetPasswords((prev) => ({
                                ...prev,
                                [admin.id]: e.target.value,
                              }))
                            }
                            className="flex-1 px-3 py-1.5 rounded-lg border border-[#E2DFEC] text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleResetAdminPassword(admin.id)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#101014] text-white hover:bg-[#7138D8] cursor-pointer whitespace-nowrap"
                          >
                            Reset
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}
      </main>
    </div>
  );
}
