import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Bell,
  Building2,
  Car,
  Check,
  Clock,
  Compass,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  PhoneCall,
  Plus,
  Minus,
  ShieldAlert,
  Sparkles,
  Star,
  UtensilsCrossed,
  Wifi,
} from 'lucide-react';
import { GUEST_UI, pickLang } from '../lib/i18n.ts';
import { buildWifiQrPayload, generateQrDataUrl } from '../lib/qr.ts';
import type {
  GuestRequest,
  LanguageCode,
  MenuItem,
  PublicHotelBundle,
} from '../types/kavra.ts';

interface GuestConciergeProps {
  slug: string;
  initialRoom?: string;
  onExitGuest: () => void;
}

type SectionKey =
  | 'home'
  | 'info'
  | 'wifi'
  | 'room_service'
  | 'restaurant'
  | 'transportation'
  | 'explore'
  | 'offers'
  | 'feedback'
  | 'contact';

const SERVICE_ICONS: Record<string, typeof Wifi> = {
  info: Building2,
  wifi: Wifi,
  room_service: Bell,
  restaurant: UtensilsCrossed,
  transportation: Car,
  explore: Compass,
  offers: Sparkles,
  feedback: Star,
  contact: PhoneCall,
};

export function GuestConcierge({ slug, initialRoom = '', onExitGuest }: GuestConciergeProps) {
  const [bundle, setBundle] = useState<PublicHotelBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [lang, setLang] = useState<LanguageCode>('en');
  const [activeSection, setActiveSection] = useState<SectionKey>('home');
  const [selectedRoom, setSelectedRoom] = useState(initialRoom || '');

  // Wi-Fi state
  const [wifiQrUrl, setWifiQrUrl] = useState('');
  const [copiedWifi, setCopiedWifi] = useState(false);

  // Room request state
  const [reqType, setReqType] = useState('');
  const [reqMsg, setReqMsg] = useState('');
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqSuccess, setReqSuccess] = useState(false);
  const [reqError, setReqError] = useState('');
  const [sessionRequests, setSessionRequests] = useState<GuestRequest[]>([]);

  // Restaurant tray state
  const [menuCategoryFilter, setMenuCategoryFilter] = useState('all');
  const [tray, setTray] = useState<Record<string, number>>({});
  const [orderNotes, setOrderNotes] = useState('');
  const [orderSent, setOrderSent] = useState(false);
  const [orderSubmitting, setOrderSubmitting] = useState(false);

  // Explore filter
  const [exploreFilter, setExploreFilter] = useState('all');

  // Offers feedback
  const [requestedOfferId, setRequestedOfferId] = useState<string | null>(null);

  // Feedback form
  const [guestName, setGuestName] = useState('');
  const [overallRating, setOverallRating] = useState(5);
  const [cleanlinessRating, setCleanlinessRating] = useState(5);
  const [staffRating, setStaffRating] = useState(5);
  const [restaurantRating, setRestaurantRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');

  const ui = GUEST_UI[lang];
  const isRtl = lang === 'ar';

  useEffect(() => {
    setLoading(true);
    setErrorMsg('');
    const qrQuery = initialRoom ? `?room=${encodeURIComponent(initialRoom)}&qr=1` : '';
    fetch(`/api/public/hotels/${encodeURIComponent(slug)}${qrQuery}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not load hotel guide');
        }
        setBundle(data);
        if (!initialRoom && Array.isArray(data.rooms) && data.rooms.length > 0) {
          setSelectedRoom((prev) => prev || data.rooms[0].number);
        }
      })
      .catch((err: Error) => {
        setErrorMsg(err.message);
      })
      .finally(() => setLoading(false));
  }, [slug, initialRoom]);

  useEffect(() => {
    setReqType(ui.requestTypes[0]);
  }, [lang, ui.requestTypes]);

  useEffect(() => {
    if (!bundle?.wifi) return;
    const payload = buildWifiQrPayload({
      ssid: bundle.wifi.ssid,
      password: bundle.wifi.password,
      encryption: bundle.wifi.encryption,
      hidden: bundle.wifi.hidden,
    });
    generateQrDataUrl(payload, 280)
      .then(setWifiQrUrl)
      .catch(() => setWifiQrUrl(''));
  }, [bundle?.wifi]);

  const trayItems = useMemo(() => {
    if (!bundle) return [];
    return Object.entries(tray)
      .filter(([, qty]) => qty > 0)
      .map(([itemId, qty]) => {
        const item = bundle.menuItems.find((m) => m.id === itemId);
        return item ? { item, qty } : null;
      })
      .filter((x): x is { item: MenuItem; qty: number } => Boolean(x));
  }, [tray, bundle]);

  const trayTotal = useMemo(
    () => trayItems.reduce((sum, entry) => sum + entry.item.price * entry.qty, 0),
    [trayItems],
  );

  const navigateSection = (section: SectionKey) => {
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyWifi = async () => {
    const pass = bundle?.wifi?.password;
    if (!pass) return;
    let success = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(pass);
        success = true;
      }
    } catch {
      success = false;
    }
    if (!success) {
      const ta = document.createElement('textarea');
      ta.value = pass;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        success = document.execCommand('copy');
      } catch {
        success = false;
      }
      document.body.removeChild(ta);
    }
    if (success) {
      setCopiedWifi(true);
      setTimeout(() => setCopiedWifi(false), 2500);
    }
  };

  const handleRoomRequestSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!bundle) return;
    setReqError('');
    setReqSuccess(false);
    if (!selectedRoom.trim()) {
      setReqError(ui.selectRoom);
      return;
    }

    setReqSubmitting(true);
    try {
      const res = await fetch(`/api/public/hotels/${encodeURIComponent(slug)}/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomNumber: selectedRoom,
          requestType: reqType,
          category: reqType.toLowerCase().includes('maintenance') || reqType.includes('صيانة')
            ? 'maintenance'
            : reqType.toLowerCase().includes('room service')
              ? 'room_service'
              : 'housekeeping',
          message: reqMsg,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReqError(data.error || 'Could not submit request.');
      } else {
        setSessionRequests((prev) => [data.request, ...prev]);
        setReqMsg('');
        setReqSuccess(true);
      }
    } catch {
      setReqError('Connection failed. Please try again.');
    } finally {
      setReqSubmitting(false);
    }
  };

  const handlePlaceDiningOrder = async () => {
    if (!bundle || trayItems.length === 0) return;
    setOrderSubmitting(true);
    setOrderSent(false);
    const summary = trayItems
      .map((entry) => `${entry.qty}x ${pickLang(entry.item.name, 'en')}`)
      .join(', ');
    try {
      const res = await fetch(`/api/public/hotels/${encodeURIComponent(slug)}/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomNumber: selectedRoom || 'Guest',
          requestType: 'Room service',
          category: 'restaurant_order',
          message: orderNotes || 'In-room dining order',
          itemsSummary: summary,
          totalAmount: trayTotal,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSessionRequests((prev) => [data.request, ...prev]);
        setTray({});
        setOrderNotes('');
        setOrderSent(true);
      }
    } finally {
      setOrderSubmitting(false);
    }
  };

  const handleRequestOffer = async (offerId: string, offerTitle: string) => {
    setRequestedOfferId(offerId);
    try {
      const res = await fetch(`/api/public/hotels/${encodeURIComponent(slug)}/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomNumber: selectedRoom || 'Guest',
          requestType: `Special Offer: ${offerTitle}`,
          category: 'concierge',
          message: `Guest expressed interest in offer "${offerTitle}".`,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setSessionRequests((prev) => [data.request, ...prev]);
      }
    } catch {
      // handled visually
    }
  };

  const handleFeedbackSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedbackError('');
    setFeedbackSuccess(false);
    if (!feedbackComment.trim()) {
      setFeedbackError(ui.writtenFeedback);
      return;
    }

    setFeedbackSubmitting(true);
    try {
      const res = await fetch(`/api/public/hotels/${encodeURIComponent(slug)}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomNumber: selectedRoom || 'Guest',
          guestName: guestName.trim() || 'Hotel Guest',
          overallRating,
          cleanlinessRating,
          staffRating,
          restaurantRating,
          comment: feedbackComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackError(data.error || 'Could not save feedback.');
      } else {
        setFeedbackComment('');
        setFeedbackSuccess(true);
      }
    } catch {
      setFeedbackError('Connection error.');
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F6FA] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-[#E7E4F0] p-8 text-center space-y-3">
          <div className="w-10 h-10 rounded-full border-2 border-[#7138D8] border-t-transparent animate-spin mx-auto" />
          <div className="text-sm font-medium text-[#202027]/75">Loading digital concierge...</div>
        </div>
      </div>
    );
  }

  if (errorMsg || !bundle) {
    return (
      <div className="min-h-screen bg-[#F7F6FA] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-[#E7E4F0] p-8 text-center space-y-4">
          <ShieldAlert className="w-8 h-8 text-[#7138D8] mx-auto" />
          <h1 className="text-xl font-semibold text-[#101014]">Property Unavailable</h1>
          <p className="text-sm text-[#202027]/70">{errorMsg || 'Hotel not found.'}</p>
          <button
            type="button"
            onClick={onExitGuest}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#101014] text-white hover:bg-[#7138D8] transition-colors cursor-pointer"
          >
            Return to KAVRA
          </button>
        </div>
      </div>
    );
  }

  const { hotel, wifi, rooms, services, menuCategories, menuItems, transportation, attractions, offers } =
    bundle;

  const filteredMenuItems =
    menuCategoryFilter === 'all'
      ? menuItems
      : menuItems.filter((m) => m.categoryId === menuCategoryFilter);

  const filteredAttractions =
    exploreFilter === 'all'
      ? attractions
      : attractions.filter((a) => a.category === exploreFilter);

  const renderStars = (value: number, onChange: (n: number) => void) => (
    <div className="flex items-center gap-1.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          aria-label={`Rate ${n} stars`}
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-[#F7F6FA] transition-colors cursor-pointer"
        >
          <Star
            className={`w-5 h-5 ${
              n <= value ? 'fill-[#7138D8] text-[#7138D8]' : 'text-[#D6D2E4]'
            }`}
          />
        </button>
      ))}
    </div>
  );

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="min-h-screen bg-[#F7F6FA] text-[#202027] pb-24 lg:pb-12">
      {/* Compact Sticky Top Utility Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#ECE9F4] h-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {activeSection !== 'home' ? (
              <button
                type="button"
                onClick={() => setActiveSection('home')}
                className="min-h-[44px] min-w-[44px] -mx-2 flex items-center justify-center rounded-xl text-[#101014] hover:bg-[#F7F6FA] cursor-pointer"
                aria-label={ui.backHome}
              >
                <ArrowLeft className={`w-5 h-5 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
            ) : (
              <button
                type="button"
                onClick={onExitGuest}
                className="text-xs font-semibold tracking-wider text-[#202027]/60 hover:text-[#7138D8] transition-colors whitespace-nowrap cursor-pointer"
              >
                KAVRA
              </button>
            )}
            <span className="text-sm font-semibold text-[#101014] truncate">{hotel.name}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Language Segmented Selector */}
            <div className="flex items-center p-0.5 rounded-lg bg-[#F7F6FA] border border-[#E7E4F0]">
              {(['en', 'fr', 'ar'] as LanguageCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    lang === code
                      ? 'bg-[#101014] text-white'
                      : 'text-[#202027]/70 hover:text-[#101014]'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Main Responsive Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 space-y-6">
        {/* Hero Cover Card */}
        <section className="relative rounded-3xl overflow-hidden bg-[#101014] text-white border border-[#E7E4F0]">
          <img
            src={hotel.coverImage}
            alt={hotel.name}
            referrerPolicy="no-referrer"
            className="w-full h-56 sm:h-72 object-cover opacity-80"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#101014] via-[#101014]/55 to-transparent"
            aria-hidden="true"
          />

          <div className="relative sm:absolute sm:inset-x-0 sm:bottom-0 p-5 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="flex items-start gap-4">
              {hotel.logoImage ? (
                <img
                  src={hotel.logoImage}
                  alt={hotel.name}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-2xl object-cover border border-white/25 bg-white shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-[#7138D8] text-white font-serif text-xl font-semibold flex items-center justify-center border border-white/20 shrink-0">
                  {hotel.logoText}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#B99AFF]">
                  <span>{hotel.location}</span>
                  {hotel.isDemo && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{ui.sampleBadge}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {bundle.feedbackSummary.averageOverall} ★ ({bundle.feedbackSummary.count}{' '}
                    {ui.guestReviewsCount})
                  </span>
                </div>
                <h1 className="font-serif text-2xl sm:text-4xl font-semibold text-white leading-tight">
                  {hotel.name}
                </h1>
                <p className="text-sm text-white/80 max-w-2xl leading-relaxed">
                  {pickLang(hotel.welcomeMessage, lang)}
                </p>
              </div>
            </div>

            {/* Room Selector & Quick Contact Reception */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {rooms.length > 0 && (
                <label className="flex items-center gap-2 bg-white/15 backdrop-blur-md border border-white/20 rounded-xl px-3 py-2 text-xs text-white">
                  <span className="text-white/75">{ui.roomLabel}:</span>
                  <select
                    value={selectedRoom}
                    onChange={(e) => setSelectedRoom(e.target.value)}
                    className="bg-transparent font-mono font-semibold text-white focus:outline-none cursor-pointer"
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.number} className="text-[#101014]">
                        {r.number}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <button
                type="button"
                onClick={() => setActiveSection('contact')}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#7138D8] text-white hover:bg-[#5E2BC0] transition-colors cursor-pointer whitespace-nowrap"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                {ui.contactReception}
              </button>
            </div>
          </div>
        </section>

        {/* Desktop Section Tabs (Hidden on Mobile where bottom bar handles primary routes) */}
        <nav className="hidden lg:flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => navigateSection('home')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeSection === 'home'
                ? 'bg-[#101014] text-white'
                : 'bg-white border border-[#E7E4F0] text-[#202027]/75 hover:text-[#7138D8]'
            }`}
          >
            {ui.backHome}
          </button>
          {services.map((svc) => (
            <button
              key={svc.id}
              type="button"
              onClick={() => navigateSection((svc.key as SectionKey) || 'home')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeSection === svc.key
                  ? 'bg-[#7138D8] text-white'
                  : 'bg-white border border-[#E7E4F0] text-[#202027]/75 hover:text-[#7138D8]'
              }`}
            >
              {pickLang(svc.title, lang)}
            </button>
          ))}
        </nav>

        {/* HOME GRID OF SERVICE CARDS */}
        {activeSection === 'home' && (
          <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {services.map((svc) => {
              const IconComp = SERVICE_ICONS[svc.key] || Sparkles;
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => {
                    const validKeys: SectionKey[] = [
                      'info',
                      'wifi',
                      'room_service',
                      'restaurant',
                      'transportation',
                      'explore',
                      'offers',
                      'feedback',
                      'contact',
                    ];
                    navigateSection(
                      validKeys.includes(svc.key as SectionKey)
                        ? (svc.key as SectionKey)
                        : 'room_service',
                    );
                  }}
                  className="group text-start rounded-2xl bg-white border border-[#E7E4F0] hover:border-[#7138D8] p-5 transition-colors cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="w-11 h-11 rounded-xl bg-[#F7F6FA] group-hover:bg-[#7138D8] text-[#7138D8] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                      <IconComp className="w-5 h-5" />
                    </div>
                    {svc.imageUrl && (
                      <img
                        src={svc.imageUrl}
                        alt={pickLang(svc.title, lang)}
                        referrerPolicy="no-referrer"
                        className="w-16 h-12 rounded-lg object-cover border border-[#ECE9F4] shrink-0"
                      />
                    )}
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-[#101014] group-hover:text-[#7138D8] transition-colors">
                      {pickLang(svc.title, lang)}
                    </h2>
                    <p className="mt-1 text-sm text-[#202027]/70 leading-relaxed">
                      {pickLang(svc.description, lang)}
                    </p>
                  </div>
                </button>
              );
            })}
          </section>
        )}

        {/* A. HOTEL INFORMATION */}
        {activeSection === 'info' && (
          <section className="rounded-3xl bg-white border border-[#E7E4F0] p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-2xl font-semibold text-[#101014]">
                {pickLang(services.find((s) => s.key === 'info')?.title, lang) || 'Hotel Information'}
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('home')}
                className="text-xs font-semibold text-[#7138D8] hover:underline cursor-pointer"
              >
                {ui.backHome}
              </button>
            </div>

            <p className="text-sm text-[#202027]/75 leading-relaxed max-w-3xl">
              {pickLang(hotel.description, lang)}
            </p>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-[#F7F6FA] border border-[#ECE9F4]">
                <div className="flex items-center gap-2 text-xs text-[#202027]/60">
                  <Clock className="w-3.5 h-3.5 text-[#7138D8]" />
                  <span>{ui.checkIn}</span>
                </div>
                <div className="mt-1.5 font-mono text-lg font-semibold text-[#101014] tabular-nums">
                  {hotel.checkInTime}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#F7F6FA] border border-[#ECE9F4]">
                <div className="flex items-center gap-2 text-xs text-[#202027]/60">
                  <Clock className="w-3.5 h-3.5 text-[#7138D8]" />
                  <span>{ui.checkOut}</span>
                </div>
                <div className="mt-1.5 font-mono text-lg font-semibold text-[#101014] tabular-nums">
                  {hotel.checkOutTime}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#F7F6FA] border border-[#ECE9F4]">
                <div className="flex items-center gap-2 text-xs text-[#202027]/60">
                  <UtensilsCrossed className="w-3.5 h-3.5 text-[#7138D8]" />
                  <span>{ui.breakfast}</span>
                </div>
                <div className="mt-1.5 font-mono text-base font-semibold text-[#101014] tabular-nums">
                  {hotel.breakfastHours}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#F7F6FA] border border-[#ECE9F4]">
                <div className="flex items-center gap-2 text-xs text-[#202027]/60">
                  <Bell className="w-3.5 h-3.5 text-[#7138D8]" />
                  <span>{ui.reception}</span>
                </div>
                <div className="mt-1.5 text-base font-semibold text-[#101014]">
                  {hotel.receptionHours}
                </div>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-6 pt-2 border-t border-[#ECE9F4]">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#202027]/60">{ui.address}</div>
                <div className="flex items-start gap-2.5 text-sm text-[#101014]">
                  <MapPin className="w-4 h-4 text-[#7138D8] shrink-0 mt-0.5" />
                  <span>{hotel.address}</span>
                </div>
                <div className="pt-3 text-xs font-semibold text-[#202027]/60">{ui.emergency}</div>
                <div className="flex items-center gap-2.5 text-sm font-medium text-[#101014]">
                  <ShieldAlert className="w-4 h-4 text-[#7138D8] shrink-0" />
                  <span>{hotel.emergencyContact}</span>
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#202027]/60 mb-2.5">{ui.facilities}</div>
                <ul className="grid sm:grid-cols-2 gap-2">
                  {hotel.facilities.map((fac, idx) => (
                    <li key={idx} className="flex items-center gap-2 text-sm text-[#202027]">
                      <Check className="w-4 h-4 text-[#7138D8] shrink-0" />
                      <span>{fac}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )}

        {/* B. WI-FI */}
        {activeSection === 'wifi' && (
          <section className="rounded-3xl bg-white border border-[#E7E4F0] p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 mb-6">
              <h2 className="text-2xl font-semibold text-[#101014]">{ui.wifiTitle}</h2>
              <button
                type="button"
                onClick={() => setActiveSection('home')}
                className="text-xs font-semibold text-[#7138D8] hover:underline cursor-pointer"
              >
                {ui.backHome}
              </button>
            </div>

            <div className="grid md:grid-cols-12 gap-8 items-center">
              <div className="md:col-span-7 space-y-4">
                <div className="p-4 rounded-2xl bg-[#F7F6FA] border border-[#ECE9F4]">
                  <div className="text-xs text-[#202027]/60">{ui.networkName}</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-[#101014]">
                    {wifi.ssid}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#F7F6FA] border border-[#ECE9F4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#202027]/60">{ui.wifiPassword}</div>
                    <div className="mt-1 font-mono text-lg font-semibold text-[#101014]">
                      {wifi.password || 'Open Network'}
                    </div>
                  </div>
                  {wifi.password && (
                    <button
                      type="button"
                      onClick={handleCopyWifi}
                      className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#7138D8] text-white hover:bg-[#5E2BC0] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {copiedWifi ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      {copiedWifi ? ui.copied : ui.copyPassword}
                    </button>
                  )}
                </div>

                <div className="space-y-1.5 pt-2">
                  <div className="text-xs font-semibold text-[#202027]/60">{ui.connectionGuide}</div>
                  <p className="text-sm text-[#202027]/80 leading-relaxed">
                    {pickLang(wifi.instructions, lang)}
                  </p>
                </div>
              </div>

              <div className="md:col-span-5 flex flex-col items-center justify-center p-6 rounded-2xl bg-[#F7F6FA] border border-[#ECE9F4]">
                {wifiQrUrl ? (
                  <img
                    src={wifiQrUrl}
                    alt={`Wi-Fi QR Code for ${wifi.ssid}`}
                    className="w-48 h-48 rounded-xl bg-white p-2 border border-[#E7E4F0]"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-48 h-48 bg-white rounded-xl animate-pulse" />
                )}
                <p className="mt-3 text-xs font-medium text-center text-[#202027]/75">
                  {ui.scanToConnect}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* C. ROOM SERVICES */}
        {activeSection === 'room_service' && (
          <section className="grid lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleRoomRequestSubmit}
              className="lg:col-span-7 rounded-3xl bg-white border border-[#E7E4F0] p-6 sm:p-8 space-y-5"
            >
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-2xl font-semibold text-[#101014]">{ui.roomServiceTitle}</h2>
                <button
                  type="button"
                  onClick={() => setActiveSection('home')}
                  className="text-xs font-semibold text-[#7138D8] hover:underline cursor-pointer"
                >
                  {ui.backHome}
                </button>
              </div>

              {reqSuccess && (
                <div className="p-4 rounded-xl bg-[#7138D8]/10 border border-[#7138D8]/30 text-sm text-[#101014]">
                  {ui.requestSubmitted}
                </div>
              )}
              {reqError && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                  {reqError}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                    {ui.roomLabel} *
                  </label>
                  <input
                    type="text"
                    required
                    value={selectedRoom}
                    onChange={(e) => setSelectedRoom(e.target.value)}
                    placeholder="e.g. 104"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] font-mono text-sm focus:outline-none focus:border-[#7138D8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                    {ui.requestType}
                  </label>
                  <select
                    value={reqType}
                    onChange={(e) => setReqType(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm bg-white focus:outline-none focus:border-[#7138D8]"
                  >
                    {ui.requestTypes.map((rt) => (
                      <option key={rt} value={rt}>
                        {rt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Quick tap request type chips */}
              <div className="flex flex-wrap gap-2">
                {ui.requestTypes.map((rt) => (
                  <button
                    key={rt}
                    type="button"
                    onClick={() => setReqType(rt)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                      reqType === rt
                        ? 'bg-[#7138D8] text-white border-[#7138D8]'
                        : 'bg-[#F7F6FA] text-[#202027] border-[#E7E4F0] hover:border-[#7138D8]'
                    }`}
                  >
                    {rt}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                  {ui.optionalNotes}
                </label>
                <textarea
                  rows={3}
                  value={reqMsg}
                  onChange={(e) => setReqMsg(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                />
              </div>

              <button
                type="submit"
                disabled={reqSubmitting}
                className="w-full min-h-[48px] py-3 rounded-xl text-sm font-semibold bg-[#101014] text-white hover:bg-[#7138D8] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {reqSubmitting ? ui.submitting : ui.submitRequest}
              </button>
            </form>

            <div className="lg:col-span-5 rounded-3xl bg-white border border-[#E7E4F0] p-6 space-y-4">
              <h3 className="text-base font-semibold text-[#101014]">{ui.recentRoomRequests}</h3>
              {sessionRequests.length === 0 ? (
                <p className="text-sm text-[#202027]/60">
                  No requests submitted during this browser session yet.
                </p>
              ) : (
                <div className="divide-y divide-[#ECE9F4]">
                  {sessionRequests.map((r) => (
                    <div key={r.id} className="py-3 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-[#101014]">
                          {ui.roomLabel} {r.roomNumber}
                        </span>
                        <span className="font-medium text-[#7138D8]">{r.status}</span>
                      </div>
                      <div className="text-sm font-medium text-[#101014]">{r.requestType}</div>
                      {r.itemsSummary && (
                        <div className="text-xs text-[#202027]/70">{r.itemsSummary}</div>
                      )}
                      {r.message && <div className="text-xs text-[#202027]/65">{r.message}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* D. RESTAURANT */}
        {activeSection === 'restaurant' && (
          <section className="space-y-6">
            <div className="rounded-3xl bg-white border border-[#E7E4F0] p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-2xl font-semibold text-[#101014]">{ui.restaurantTitle}</h2>
                <button
                  type="button"
                  onClick={() => setActiveSection('home')}
                  className="text-xs font-semibold text-[#7138D8] hover:underline cursor-pointer"
                >
                  {ui.backHome}
                </button>
              </div>

              {orderSent && (
                <div className="p-4 rounded-xl bg-[#7138D8]/10 border border-[#7138D8]/30 text-sm text-[#101014]">
                  {ui.orderSent}
                </div>
              )}

              {/* Category Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setMenuCategoryFilter('all')}
                  className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    menuCategoryFilter === 'all'
                      ? 'bg-[#101014] text-white'
                      : 'bg-[#F7F6FA] text-[#202027]/75 hover:text-[#101014]'
                  }`}
                >
                  {ui.allCategories}
                </button>
                {menuCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setMenuCategoryFilter(cat.id)}
                    className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      menuCategoryFilter === cat.id
                        ? 'bg-[#7138D8] text-white'
                        : 'bg-[#F7F6FA] text-[#202027]/75 hover:text-[#101014]'
                    }`}
                  >
                    {pickLang(cat.name, lang)}
                  </button>
                ))}
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredMenuItems.map((item) => {
                  const qty = tray[item.id] || 0;
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-[#E7E4F0] overflow-hidden bg-white flex flex-col justify-between"
                    >
                      <div>
                        <img
                          src={item.imageUrl}
                          alt={pickLang(item.name, lang)}
                          referrerPolicy="no-referrer"
                          className="w-full h-44 object-cover bg-[#F7F6FA]"
                        />
                        <div className="p-4 space-y-1.5">
                          <div className="flex items-start justify-between gap-3">
                            <h3 className="text-base font-semibold text-[#101014]">
                              {pickLang(item.name, lang)}
                            </h3>
                            <span className="font-mono text-sm font-semibold text-[#7138D8] whitespace-nowrap tabular-nums">
                              {item.price} {item.currency}
                            </span>
                          </div>
                          <p className="text-xs text-[#202027]/70 leading-relaxed">
                            {pickLang(item.description, lang)}
                          </p>
                        </div>
                      </div>

                      <div className="px-4 pb-4">
                        {qty === 0 ? (
                          <button
                            type="button"
                            onClick={() => setTray((prev) => ({ ...prev, [item.id]: 1 }))}
                            className="w-full min-h-[44px] rounded-xl text-xs font-semibold bg-[#F7F6FA] text-[#101014] hover:bg-[#7138D8] hover:text-white transition-colors cursor-pointer"
                          >
                            {ui.orderToRoom}
                          </button>
                        ) : (
                          <div className="flex items-center justify-between bg-[#101014] text-white rounded-xl px-2 py-1">
                            <button
                              type="button"
                              onClick={() =>
                                setTray((prev) => ({ ...prev, [item.id]: Math.max(0, qty - 1) }))
                              }
                              aria-label="Decrease quantity"
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="font-mono text-sm font-semibold tabular-nums">{qty}</span>
                            <button
                              type="button"
                              onClick={() => setTray((prev) => ({ ...prev, [item.id]: qty + 1 }))}
                              aria-label="Increase quantity"
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {trayItems.length > 0 && (
              <div className="rounded-2xl bg-[#101014] text-white p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-xs text-[#B99AFF]">
                      {ui.roomLabel} {selectedRoom || '—'} ·{' '}
                      {trayItems.reduce((s, e) => s + e.qty, 0)} {ui.itemsSelected}
                    </div>
                    <h3 className="text-lg font-semibold">{ui.yourOrderTray}</h3>
                  </div>
                  <div className="font-mono text-xl font-semibold tabular-nums">
                    {ui.total}: {trayTotal} {trayItems[0]?.item.currency || 'MAD'}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={selectedRoom}
                    onChange={(e) => setSelectedRoom(e.target.value)}
                    placeholder={ui.roomLabel}
                    aria-label={ui.roomLabel}
                    className="sm:w-28 min-h-[44px] px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 font-mono text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-[#B99AFF]"
                  />
                  <input
                    type="text"
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder={ui.optionalNotes}
                    className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-[#B99AFF]"
                  />
                  <button
                    type="button"
                    disabled={orderSubmitting}
                    onClick={handlePlaceDiningOrder}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl text-sm font-semibold bg-[#7138D8] text-white hover:bg-[#5E2BC0] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {orderSubmitting ? ui.submitting : ui.placeOrder}
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* E. TRANSPORTATION */}
        {activeSection === 'transportation' && (
          <section className="rounded-3xl bg-white border border-[#E7E4F0] p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-2xl font-semibold text-[#101014]">{ui.transportTitle}</h2>
              <button
                type="button"
                onClick={() => setActiveSection('home')}
                className="text-xs font-semibold text-[#7138D8] hover:underline cursor-pointer"
              >
                {ui.backHome}
              </button>
            </div>

            <div className="grid md:grid-cols-3 gap-5">
              {transportation.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#E7E4F0] bg-[#F7F6FA] p-5 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-2">
                    <div className="text-xs font-mono font-medium text-[#7138D8]">
                      {item.priceNote}
                    </div>
                    <h3 className="text-lg font-semibold text-[#101014]">
                      {pickLang(item.title, lang)}
                    </h3>
                    <p className="text-sm text-[#202027]/75 leading-relaxed">
                      {pickLang(item.description, lang)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={`tel:${item.contactPhone.replace(/\s+/g, '')}`}
                      className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl text-xs font-semibold bg-[#101014] text-white hover:bg-[#7138D8] transition-colors"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      {ui.callNow}
                    </a>
                    <a
                      href={`https://wa.me/${item.whatsapp}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl text-xs font-semibold bg-[#7138D8] text-white hover:bg-[#5E2BC0] transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      {ui.whatsappBtn}
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* F. EXPLORE LOCAL AREA */}
        {activeSection === 'explore' && (
          <section className="rounded-3xl bg-white border border-[#E7E4F0] p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-2xl font-semibold text-[#101014]">{ui.exploreTitle}</h2>
              <button
                type="button"
                onClick={() => setActiveSection('home')}
                className="text-xs font-semibold text-[#7138D8] hover:underline cursor-pointer"
              >
                {ui.backHome}
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {(['all', 'attraction', 'restaurant', 'cafe', 'shopping', 'activity'] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setExploreFilter(cat)}
                    className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                      exploreFilter === cat
                        ? 'bg-[#7138D8] text-white'
                        : 'bg-[#F7F6FA] text-[#202027]/75 hover:text-[#101014]'
                    }`}
                  >
                    {cat === 'all' ? ui.allPlaces : cat}
                  </button>
                ),
              )}
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredAttractions.map((place) => (
                <div
                  key={place.id}
                  className="rounded-2xl border border-[#E7E4F0] overflow-hidden bg-white flex flex-col justify-between"
                >
                  <div>
                    <img
                      src={place.imageUrl}
                      alt={place.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-40 object-cover bg-[#F7F6FA]"
                    />
                    <div className="p-4 space-y-1.5">
                      <div className="text-xs text-[#7138D8] font-medium capitalize">
                        {place.category} · {place.distance}
                      </div>
                      <h3 className="text-base font-semibold text-[#101014]">{place.name}</h3>
                      <p className="text-xs text-[#202027]/70 leading-relaxed">
                        {pickLang(place.description, lang)}
                      </p>
                    </div>
                  </div>
                  <div className="px-4 pb-4">
                    <a
                      href={place.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl text-xs font-semibold border border-[#E2DFEC] text-[#101014] hover:border-[#7138D8] hover:text-[#7138D8] transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      {ui.openInMaps}
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* G. SPECIAL OFFERS */}
        {activeSection === 'offers' && (
          <section className="rounded-3xl bg-white border border-[#E7E4F0] p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-2xl font-semibold text-[#101014]">{ui.offersTitle}</h2>
              <button
                type="button"
                onClick={() => setActiveSection('home')}
                className="text-xs font-semibold text-[#7138D8] hover:underline cursor-pointer"
              >
                {ui.backHome}
              </button>
            </div>

            <div className="grid md:grid-cols-3 gap-5">
              {offers.map((offer) => (
                <div
                  key={offer.id}
                  className="rounded-2xl border border-[#E7E4F0] overflow-hidden bg-white flex flex-col justify-between"
                >
                  <div>
                    <img
                      src={offer.imageUrl}
                      alt={pickLang(offer.title, lang)}
                      referrerPolicy="no-referrer"
                      className="w-full h-44 object-cover bg-[#F7F6FA]"
                    />
                    <div className="p-5 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-[#7138D8]">
                          {offer.priceLabel}
                        </span>
                        <span className="text-[#202027]/60 tabular-nums">
                          {ui.validUntil} {offer.validUntil}
                        </span>
                      </div>
                      <h3 className="text-lg font-semibold text-[#101014]">
                        {pickLang(offer.title, lang)}
                      </h3>
                      <p className="text-xs text-[#202027]/75 leading-relaxed">
                        {pickLang(offer.description, lang)}
                      </p>
                    </div>
                  </div>
                  <div className="px-5 pb-5">
                    {requestedOfferId === offer.id ? (
                      <div className="p-3 rounded-xl bg-[#7138D8]/10 text-xs font-medium text-[#7138D8]">
                        {ui.offerRequested}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRequestOffer(offer.id, pickLang(offer.title, 'en'))}
                        className="w-full min-h-[44px] rounded-xl text-xs font-semibold bg-[#101014] text-white hover:bg-[#7138D8] transition-colors cursor-pointer"
                      >
                        {ui.requestOffer}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* H. GUEST FEEDBACK */}
        {activeSection === 'feedback' && (
          <section className="rounded-3xl bg-white border border-[#E7E4F0] p-6 sm:p-8 max-w-3xl">
            <div className="flex items-center justify-between gap-4 mb-6">
              <h2 className="text-2xl font-semibold text-[#101014]">{ui.feedbackTitle}</h2>
              <button
                type="button"
                onClick={() => setActiveSection('home')}
                className="text-xs font-semibold text-[#7138D8] hover:underline cursor-pointer"
              >
                {ui.backHome}
              </button>
            </div>

            {feedbackSuccess && (
              <div className="mb-5 p-4 rounded-xl bg-[#7138D8]/10 border border-[#7138D8]/30 text-sm text-[#101014]">
                {ui.feedbackSubmitted}
              </div>
            )}
            {feedbackError && (
              <div className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                {feedbackError}
              </div>
            )}

            <form onSubmit={handleFeedbackSubmit} className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                    {ui.guestNameOpt}
                  </label>
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                    {ui.roomLabel}
                  </label>
                  <input
                    type="text"
                    value={selectedRoom}
                    onChange={(e) => setSelectedRoom(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] font-mono text-sm focus:outline-none focus:border-[#7138D8]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-[#F7F6FA] border border-[#ECE9F4]">
                <div>
                  <div className="text-xs font-medium text-[#202027]/75 mb-1">
                    {ui.overallRating}
                  </div>
                  {renderStars(overallRating, setOverallRating)}
                </div>
                <div>
                  <div className="text-xs font-medium text-[#202027]/75 mb-1">
                    {ui.cleanlinessRating}
                  </div>
                  {renderStars(cleanlinessRating, setCleanlinessRating)}
                </div>
                <div>
                  <div className="text-xs font-medium text-[#202027]/75 mb-1">
                    {ui.staffRating}
                  </div>
                  {renderStars(staffRating, setStaffRating)}
                </div>
                <div>
                  <div className="text-xs font-medium text-[#202027]/75 mb-1">
                    {ui.restaurantRating}
                  </div>
                  {renderStars(restaurantRating, setRestaurantRating)}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                  {ui.writtenFeedback} *
                </label>
                <textarea
                  rows={4}
                  required
                  value={feedbackComment}
                  onChange={(e) => setFeedbackComment(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                />
              </div>

              <button
                type="submit"
                disabled={feedbackSubmitting}
                className="min-h-[48px] px-6 py-3 rounded-xl text-sm font-semibold bg-[#7138D8] text-white hover:bg-[#5E2BC0] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {feedbackSubmitting ? ui.submitting : ui.submitFeedback}
              </button>
            </form>
          </section>
        )}

        {/* I. CONTACT RECEPTION */}
        {activeSection === 'contact' && (
          <section className="rounded-3xl bg-white border border-[#E7E4F0] p-6 sm:p-8 space-y-6 max-w-3xl">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-2xl font-semibold text-[#101014]">{ui.contactTitle}</h2>
              <button
                type="button"
                onClick={() => setActiveSection('home')}
                className="text-xs font-semibold text-[#7138D8] hover:underline cursor-pointer"
              >
                {ui.backHome}
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <a
                href={`tel:${hotel.phone.replace(/\s+/g, '')}`}
                className="p-5 rounded-2xl bg-[#101014] text-white hover:bg-[#7138D8] transition-colors flex items-center gap-4"
              >
                <PhoneCall className="w-6 h-6 shrink-0" />
                <div>
                  <div className="text-sm font-semibold">{ui.callReception}</div>
                  <div className="text-xs text-white/75 font-mono mt-0.5">{hotel.phone || 'Front Desk'}</div>
                </div>
              </a>

              <a
                href={`https://wa.me/${hotel.whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-5 rounded-2xl bg-[#7138D8] text-white hover:bg-[#5E2BC0] transition-colors flex items-center gap-4"
              >
                <MessageCircle className="w-6 h-6 shrink-0" />
                <div>
                  <div className="text-sm font-semibold">{ui.whatsappReception}</div>
                  <div className="text-xs text-white/80 font-mono mt-0.5">
                    +{hotel.whatsapp || 'WhatsApp'}
                  </div>
                </div>
              </a>

              <a
                href={`mailto:${hotel.email}`}
                className="p-5 rounded-2xl bg-[#F7F6FA] border border-[#E7E4F0] hover:border-[#7138D8] transition-colors flex items-center gap-4"
              >
                <Mail className="w-6 h-6 text-[#7138D8] shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-[#101014]">{ui.emailHotel}</div>
                  <div className="text-xs text-[#202027]/70 mt-0.5">{hotel.email}</div>
                </div>
              </a>

              <div className="p-5 rounded-2xl bg-[#F7F6FA] border border-[#E7E4F0] flex items-center gap-4">
                <ShieldAlert className="w-6 h-6 text-[#7138D8] shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-[#101014]">{ui.emergency}</div>
                  <div className="text-xs text-[#202027]/70 mt-0.5">{hotel.emergencyContact}</div>
                </div>
              </div>
            </div>
          </section>
        )}

        <footer className="pt-4 pb-6 text-center text-xs text-[#202027]/50">
          {ui.poweredBy}
        </footer>
      </main>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation Bar (<= 15% mobile height) */}
      <nav
        aria-label="Guest quick navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-[#ECE9F4] grid grid-cols-4 items-center"
      >
        <button
          type="button"
          onClick={() => setActiveSection('home')}
          className={`h-full flex flex-col items-center justify-center gap-1 cursor-pointer ${
            activeSection === 'home' ? 'text-[#7138D8]' : 'text-[#202027]/65'
          }`}
        >
          <Sparkles className="w-5 h-5" />
          <span className="text-[10px] font-semibold">{ui.homeTab}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('room_service')}
          className={`h-full flex flex-col items-center justify-center gap-1 cursor-pointer ${
            activeSection === 'room_service' ? 'text-[#7138D8]' : 'text-[#202027]/65'
          }`}
        >
          <Bell className="w-5 h-5" />
          <span className="text-[10px] font-semibold">{ui.servicesTab}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('restaurant')}
          className={`h-full flex flex-col items-center justify-center gap-1 cursor-pointer ${
            activeSection === 'restaurant' ? 'text-[#7138D8]' : 'text-[#202027]/65'
          }`}
        >
          <UtensilsCrossed className="w-5 h-5" />
          <span className="text-[10px] font-semibold">{ui.diningTab}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('wifi')}
          className={`h-full flex flex-col items-center justify-center gap-1 cursor-pointer ${
            activeSection === 'wifi' ? 'text-[#7138D8]' : 'text-[#202027]/65'
          }`}
        >
          <Wifi className="w-5 h-5" />
          <span className="text-[10px] font-semibold">{ui.wifiTab}</span>
        </button>
      </nav>
    </div>
  );
}
