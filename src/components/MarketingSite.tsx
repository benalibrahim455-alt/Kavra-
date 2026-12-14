import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Bell,
  Check,
  Globe2,
  Menu,
  QrCode,
  ShieldCheck,
  Smartphone,
  UtensilsCrossed,
  Wifi,
  X,
} from 'lucide-react';
import { KavraLogo } from './KavraLogo.tsx';
import { generateQrDataUrl, getHotelGuestUrl } from '../lib/qr.ts';
import type { LanguageCode, PlanName, PricingPlan } from '../types/kavra.ts';

interface MarketingSiteProps {
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  onOpenGuestDemo: (slug?: string) => void;
  onOpenAuth: (mode?: 'hotel' | 'super_admin' | 'register') => void;
}

const MARKETING_TEXT: Record<
  LanguageCode,
  {
    navPlatform: string;
    navDemo: string;
    navPricing: string;
    navAbout: string;
    navContact: string;
    navCta: string;
    kicker: string;
    heroTitle: string;
    heroDesc: string;
    ctaStart: string;
    ctaExplore: string;
    openLiveDemo: string;
    proof1: string;
    proof2: string;
    proof3: string;
    proof4: string;
    qrKicker: string;
    qrTitle: string;
    qrDesc: string;
    launchRoyal: string;
    openAdmin: string;
    aboutKicker: string;
    aboutTitle: string;
    pricingKicker: string;
    pricingTitle: string;
    contactKicker: string;
    contactTitle: string;
    submitInquiry: string;
  }
> = {
  en: {
    navPlatform: 'Platform',
    navDemo: 'Guest Demo',
    navPricing: 'Pricing',
    navAbout: 'About',
    navContact: 'Contact',
    navCta: 'Hotel Portal',
    kicker: 'Smart Hospitality · Better Guest Experiences',
    heroTitle: 'The Smarter Way to Experience Hospitality.',
    heroDesc:
      'KAVRA equips hotels, riads, guesthouses, and resorts with scannable in-room QR guides, instant Wi-Fi connection, multilingual dining menus, and a unified operations dashboard.',
    ctaStart: 'Get Started',
    ctaExplore: 'Explore Platform',
    openLiveDemo: 'Open Live Guest Concierge',
    proof1: 'Routine front-desk phone inquiries',
    proof2: 'English, French & Arabic with RTL',
    proof3: 'Instant QR guide with zero app install',
    proof4: 'Direct spa & in-room dining requests',
    qrKicker: 'Instant QR Concierge',
    qrTitle: 'One permanent QR code per property. Updated in real time from your desk.',
    qrDesc:
      'Place printed KAVRA plaques in suites, lobbies, or dining tables. Whenever you update your Wi-Fi password, seasonal menu, or breakfast hours, your hotel QR code keeps working without reprinting a single card.',
    launchRoyal: 'Launch Royal Palace Demo',
    openAdmin: 'Open Hotel Admin',
    aboutKicker: 'About KAVRA',
    aboutTitle: 'Crafted for modern riads, independent hotels, and luxury resorts.',
    pricingKicker: 'Transparent Demo Plans',
    pricingTitle: 'Flexible plans built for every property size.',
    contactKicker: 'Partner With KAVRA',
    contactTitle: 'Bring smart digital hospitality to your property.',
    submitInquiry: 'Submit Inquiry',
  },
  fr: {
    navPlatform: 'Plateforme',
    navDemo: 'Démo Client',
    navPricing: 'Tarifs',
    navAbout: 'À Propos',
    navContact: 'Contact',
    navCta: 'Portail Hôtel',
    kicker: 'Hospitalité Intelligente · Expérience Client Augmentée',
    heroTitle: 'The Smarter Way to Experience Hospitality.',
    heroDesc:
      'KAVRA offre aux hôtels, riads et resorts des guides digitaux par QR code, une connexion Wi-Fi instantanée, des menus multilingues et un tableau de bord centralisé.',
    ctaStart: 'Commencer',
    ctaExplore: 'Explorer la Plateforme',
    openLiveDemo: 'Ouvrir la Conciergerie Live',
    proof1: 'Appels répétitifs à la réception',
    proof2: 'Français, Anglais & Arabe (RTL)',
    proof3: 'Accès QR instantané sans application',
    proof4: 'Commandes spa & room service directes',
    qrKicker: 'Conciergerie QR Instantanée',
    qrTitle: 'Un QR code permanent par établissement. Mis à jour en temps réel.',
    qrDesc:
      'Placez vos plaques KAVRA dans les suites et à la réception. Modifiez le mot de passe Wi-Fi ou la carte du restaurant à tout moment sans jamais réimprimer vos codes QR.',
    launchRoyal: 'Lancer la Démo Royal Palace',
    openAdmin: 'Ouvrir Admin Hôtel',
    aboutKicker: 'À Propos de KAVRA',
    aboutTitle: 'Conçu pour les riads modernes, hôtels indépendants et resorts.',
    pricingKicker: 'Offres Démo Transparentes',
    pricingTitle: 'Des formules adaptées à chaque établissement.',
    contactKicker: 'Rejoindre KAVRA',
    contactTitle: 'Digitalisez l’accueil de votre établissement.',
    submitInquiry: 'Envoyer la Demande',
  },
  ar: {
    navPlatform: 'المنصة',
    navDemo: 'تجربة النزيل',
    navPricing: 'الأسعار',
    navAbout: 'عن كافرا',
    navContact: 'تواصل معنا',
    navCta: 'بوابة الفندق',
    kicker: 'ضيافة ذكية · تجربة نزلاء أفضل',
    heroTitle: 'الطريقة الأذكى لتجربة الضيافة الفندقية.',
    heroDesc:
      'تمنح منصة KAVRA الفنادق والرياضات والمنتجعات دليلاً رقمياً عبر رمز QR، واتصالاً فورياً بالواي فاي، وقوائم طعام متعددة اللغات، ولوحة تحكم شاملة لإدارة الطلبات.',
    ctaStart: 'ابدأ الآن',
    ctaExplore: 'استكشف المنصة',
    openLiveDemo: 'افتح تجربة الكونسيرج المباشرة',
    proof1: 'انخفاض المكالمات الروتينية للاستقبال',
    proof2: 'العربية (RTL) والفرنسية والإنجليزية',
    proof3: 'وصول فوري عبر QR بدون تحميل تطبيق',
    proof4: 'زيادة طلبات المطعم والسبا من الغرفة',
    qrKicker: 'كونسيرج QR الفوري',
    qrTitle: 'رمز QR دائم لكل فندق يتحدث تلقائياً من لوحة الإدارة.',
    qrDesc:
      'ضع بطاقات KAVRA داخل الغرف واللوبي. عند تعديل كلمة مرور الواي فاي أو قائمة المطعم أو مواعيد الإفطار، يبقى نفس الرمز يعمل فوراً دون إعادة طباعة.',
    launchRoyal: 'تشغيل نموذج فندق القصر الملكي',
    openAdmin: 'فتح لوحة إدارة الفندق',
    aboutKicker: 'عن منصة KAVRA',
    aboutTitle: 'مصممة خصيصاً للرياضات المغربية والفنادق العصرية والمنتجعات.',
    pricingKicker: 'خطط الاشتراك التجريبية',
    pricingTitle: 'باقات مرنة تناسب جميع أحجام الفنادق.',
    contactKicker: 'انضم إلى KAVRA',
    contactTitle: 'ارتقِ بتجربة ضيوف فندقك اليوم.',
    submitInquiry: 'إرسال الطلب',
  },
};

export function MarketingSite({
  lang,
  onChangeLang,
  onOpenGuestDemo,
  onOpenAuth,
}: MarketingSiteProps) {
  const [plans, setPlans] = useState<PricingPlan[]>([]);
  const [qrUrl, setQrUrl] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [phoneTab, setPhoneTab] = useState<'concierge' | 'wifi' | 'dining'>('concierge');

  const [hotelName, setHotelName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [roomCount, setRoomCount] = useState('10–30 rooms');
  const [planInterest, setPlanInterest] = useState<PlanName>('Professional');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedOk, setSubmittedOk] = useState(false);
  const [formError, setFormError] = useState('');

  const t = MARKETING_TEXT[lang];
  const isRtl = lang === 'ar';
  const demoGuestUrl = getHotelGuestUrl('royal-palace');

  useEffect(() => {
    fetch('/api/public/plans')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.plans)) setPlans(data.plans);
      })
      .catch(() => {});

    generateQrDataUrl(demoGuestUrl, 280)
      .then(setQrUrl)
      .catch(() => {});
  }, [demoGuestUrl]);

  const handleSelectPlan = (planName: PlanName) => {
    setPlanInterest(planName);
    const el = document.getElementById('contact');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleInquirySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSubmittedOk(false);
    if (!hotelName.trim() || !contactName.trim() || !email.includes('@')) {
      setFormError('Please enter your hotel name, your name, and a valid work email.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/public/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hotelName,
          contactName,
          email,
          phone,
          roomCount,
          planInterest,
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Could not submit inquiry.');
      } else {
        setSubmittedOk(true);
        setHotelName('');
        setContactName('');
        setEmail('');
        setPhone('');
        setMessage('');
      }
    } catch {
      setFormError('Network error while sending inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="min-h-screen bg-white text-[#202027]">
      {/* 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#ECE9F4]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="focus-visible:outline-2 focus-visible:outline-[#7138D8] rounded-md">
            <KavraLogo />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#202027]/80">
            <a href="#platform" className="hover:text-[#7138D8] transition-colors whitespace-nowrap shrink-0">
              {t.navPlatform}
            </a>
            <button
              type="button"
              onClick={() => onOpenGuestDemo('royal-palace')}
              className="hover:text-[#7138D8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.navDemo}
            </button>
            <a href="#pricing" className="hover:text-[#7138D8] transition-colors whitespace-nowrap shrink-0">
              {t.navPricing}
            </a>
            <a href="#about" className="hover:text-[#7138D8] transition-colors whitespace-nowrap shrink-0">
              {t.navAbout}
            </a>
            <a href="#contact" className="hover:text-[#7138D8] transition-colors whitespace-nowrap shrink-0">
              {t.navContact}
            </a>
          </nav>

          <div className="hidden md:flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('hotel')}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-[#101014] text-white hover:bg-[#7138D8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.navCta}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#101014]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#ECE9F4] bg-white px-6 py-4 space-y-2">
            <a
              href="#platform"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 text-sm font-medium text-[#202027]"
            >
              {t.navPlatform}
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenGuestDemo('royal-palace');
              }}
              className="block w-full text-start py-2.5 text-sm font-medium text-[#7138D8]"
            >
              {t.navDemo}
            </button>
            <a
              href="#pricing"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 text-sm font-medium text-[#202027]"
            >
              {t.navPricing}
            </a>
            <a
              href="#about"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 text-sm font-medium text-[#202027]"
            >
              {t.navAbout}
            </a>
            <a
              href="#contact"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 text-sm font-medium text-[#202027]"
            >
              {t.navContact}
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth('hotel');
              }}
              className="mt-2 w-full py-3 rounded-lg text-sm font-medium bg-[#101014] text-white"
            >
              {t.navCta}
            </button>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="top" className="relative bg-[#101014] text-white overflow-hidden">
        <img
          src="/src/assets/images/hero_luxury_riad_1797177953634.jpg"
          alt="Luxury boutique hotel courtyard in Marrakech at twilight"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-45"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#101014] via-[#101014]/88 to-[#101014]/65"
          aria-hidden="true"
        />

        <div className="relative max-w-7xl mx-auto px-6 py-16 lg:py-24 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm font-medium tracking-wide text-[#B99AFF]">{t.kicker}</p>
              <div className="inline-flex items-center p-0.5 rounded-lg bg-white/10 border border-white/15">
                {(['en', 'fr', 'ar'] as LanguageCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onChangeLang(code)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      lang === code ? 'bg-[#7138D8] text-white' : 'text-white/75 hover:text-white'
                    }`}
                  >
                    {code.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <h1
              className="font-semibold tracking-tight text-white leading-[1.08] max-w-2xl"
              style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.75rem)', textWrap: 'balance' }}
            >
              {t.heroTitle}
            </h1>
            <p className="text-base sm:text-lg text-white/80 leading-relaxed max-w-xl">
              {t.heroDesc}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-[#7138D8] text-white hover:bg-[#5E2BC0] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.ctaStart}
                <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
              <a
                href="#platform"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold border border-white/25 text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
              >
                {t.ctaExplore}
              </a>
            </div>
          </div>

          {/* Interactive Smartphone Concierge Preview */}
          <div className="lg:col-span-5 flex flex-col items-center lg:items-end">
            <div className="w-full max-w-[330px] rounded-[32px] bg-[#18181F] border border-white/15 p-3 shadow-2xl">
              <div className="rounded-[24px] bg-white text-[#101014] overflow-hidden">
                <div className="relative h-36 bg-[#101014]">
                  <img
                    src="/src/assets/images/royal_palace_cover_1797177953405.jpg"
                    alt="Royal Palace Hotel Marrakech terrace"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#101014]/85 via-[#101014]/30 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <div className="text-[11px] text-[#B99AFF]">Marrakech · Room 205</div>
                    <div className="font-serif text-lg font-semibold leading-tight">
                      Royal Palace Hotel
                    </div>
                  </div>
                </div>

                <div className="p-3 border-b border-[#ECE9F4] bg-[#F7F6FA]">
                  <div className="grid grid-cols-3 gap-1 p-1 bg-white rounded-xl border border-[#ECE9F4]">
                    <button
                      type="button"
                      onClick={() => setPhoneTab('concierge')}
                      className={`py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        phoneTab === 'concierge'
                          ? 'bg-[#7138D8] text-white'
                          : 'text-[#202027]/70 hover:text-[#101014]'
                      }`}
                    >
                      Concierge
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhoneTab('wifi')}
                      className={`py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        phoneTab === 'wifi'
                          ? 'bg-[#7138D8] text-white'
                          : 'text-[#202027]/70 hover:text-[#101014]'
                      }`}
                    >
                      Wi-Fi
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhoneTab('dining')}
                      className={`py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        phoneTab === 'dining'
                          ? 'bg-[#7138D8] text-white'
                          : 'text-[#202027]/70 hover:text-[#101014]'
                      }`}
                    >
                      Dining
                    </button>
                  </div>
                </div>

                <div className="p-4 space-y-3">
                  {phoneTab === 'concierge' && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="p-3 rounded-xl bg-[#F7F6FA] border border-[#ECE9F4]">
                        <Wifi className="w-4 h-4 text-[#7138D8] mb-1.5" />
                        <div className="text-xs font-semibold">Instant Wi-Fi</div>
                        <div className="text-[11px] text-[#202027]/60">1-tap connect</div>
                      </div>
                      <div className="p-3 rounded-xl bg-[#F7F6FA] border border-[#ECE9F4]">
                        <Bell className="w-4 h-4 text-[#7138D8] mb-1.5" />
                        <div className="text-xs font-semibold">Room Service</div>
                        <div className="text-[11px] text-[#202027]/60">Towels & clean</div>
                      </div>
                      <div className="p-3 rounded-xl bg-[#F7F6FA] border border-[#ECE9F4]">
                        <UtensilsCrossed className="w-4 h-4 text-[#7138D8] mb-1.5" />
                        <div className="text-xs font-semibold">Le Jardin Menu</div>
                        <div className="text-[11px] text-[#202027]/60">Order to suite</div>
                      </div>
                      <div className="p-3 rounded-xl bg-[#F7F6FA] border border-[#ECE9F4]">
                        <Globe2 className="w-4 h-4 text-[#7138D8] mb-1.5" />
                        <div className="text-xs font-semibold">EN · FR · AR</div>
                        <div className="text-[11px] text-[#202027]/60">Full RTL guide</div>
                      </div>
                    </div>
                  )}

                  {phoneTab === 'wifi' && (
                    <div className="p-3 rounded-xl bg-[#F7F6FA] border border-[#ECE9F4] space-y-2">
                      <div className="text-xs text-[#202027]/60">Network Name</div>
                      <div className="font-mono text-xs font-semibold">RoyalPalace_Guest_5G</div>
                      <div className="text-xs text-[#202027]/60 pt-1">Access Key</div>
                      <div className="font-mono text-xs bg-white px-2.5 py-1.5 rounded-lg border border-[#E7E4F0]">
                        Atlas2026!Marrakech
                      </div>
                    </div>
                  )}

                  {phoneTab === 'dining' && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[#F7F6FA] border border-[#ECE9F4]">
                        <img
                          src="/src/assets/images/cuisine_tagine_gourmet_1797177953252.jpg"
                          alt="Saffron Lamb Tagine"
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">Saffron Lamb Tagine</div>
                          <div className="text-[11px] font-mono text-[#7138D8] tabular-nums">260 MAD</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[#F7F6FA] border border-[#ECE9F4]">
                        <img
                          src="/src/assets/images/cuisine_mint_tea_pastry_1797177953267.jpg"
                          alt="Mint Tea Service"
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">Mint Tea & Pastries</div>
                          <div className="text-[11px] font-mono text-[#7138D8] tabular-nums">110 MAD</div>
                        </div>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenGuestDemo('royal-palace')}
                    className="w-full py-2.5 rounded-xl text-xs font-semibold bg-[#101014] text-white hover:bg-[#7138D8] transition-colors cursor-pointer"
                  >
                    {t.openLiveDemo}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Proof Strip Below Hero */}
      <section className="border-b border-[#ECE9F4] bg-[#F7F6FA]">
        <div className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <div className="text-2xl sm:text-3xl font-semibold text-[#101014] tabular-nums">-62%</div>
            <div className="mt-1 text-sm text-[#202027]/70">{t.proof1}</div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-semibold text-[#101014] tabular-nums">3 Languages</div>
            <div className="mt-1 text-sm text-[#202027]/70">{t.proof2}</div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-semibold text-[#101014] tabular-nums">&lt; 3 sec</div>
            <div className="mt-1 text-sm text-[#202027]/70">{t.proof3}</div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-semibold text-[#101014] tabular-nums">+28%</div>
            <div className="mt-1 text-sm text-[#202027]/70">{t.proof4}</div>
          </div>
        </div>
      </section>

      {/* Live QR Code & Guest Guide Experience Showcase */}
      <section id="platform" className="py-20 lg:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid lg:grid-cols-12 gap-12 items-center mb-20">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-sm font-medium text-[#7138D8]">{t.qrKicker}</p>
              <h2
                className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#101014] leading-tight"
                style={{ textWrap: 'balance' }}
              >
                {t.qrTitle}
              </h2>
              <p className="text-[#202027]/75 leading-relaxed">{t.qrDesc}</p>
              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onOpenGuestDemo('royal-palace')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#7138D8] text-white hover:bg-[#5E2BC0] transition-colors cursor-pointer"
                >
                  {t.launchRoyal}
                  <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('hotel')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold border border-[#E2DFEC] text-[#101014] hover:border-[#7138D8] hover:text-[#7138D8] transition-colors cursor-pointer"
                >
                  {t.openAdmin}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-3xl bg-[#F7F6FA] border border-[#E7E4F0] p-8 flex flex-col sm:flex-row items-center gap-8">
                <div className="bg-white p-4 rounded-2xl border border-[#E7E4F0] shrink-0">
                  {qrUrl ? (
                    <img
                      src={qrUrl}
                      alt="Scannable QR code for Royal Palace Hotel guest experience"
                      className="w-44 h-44 block"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-44 h-44 bg-[#F7F6FA] rounded-xl" />
                  )}
                </div>
                <div className="space-y-3 text-center sm:text-start">
                  <div className="text-xs font-medium text-[#7138D8]">
                    Live Scannable Demo · Marrakech
                  </div>
                  <h3 className="text-xl font-semibold text-[#101014]">
                    Royal Palace Hotel
                  </h3>
                  <p className="text-sm text-[#202027]/70 leading-relaxed">
                    Scan with your smartphone camera or open directly to inspect the full guest
                    concierge in English, French, and Arabic.
                  </p>
                  <div className="font-mono text-xs text-[#202027]/60 break-all">
                    /hotel/royal-palace
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4 mb-10">
            <p className="text-sm font-medium text-[#7138D8]">Platform Architecture</p>
            <h2 className="text-3xl font-semibold tracking-tight text-[#101014] max-w-2xl">
              Built for guests on arrival, engineered for hospitality teams.
            </h2>
          </div>

          <div className="grid md:grid-cols-6 gap-5">
            <div className="md:col-span-3 rounded-2xl border border-[#E7E4F0] bg-white p-7 space-y-3">
              <div className="flex items-center justify-between text-xs font-medium text-[#7138D8]">
                <span>01. Guest QR & Room Routing</span>
                <QrCode className="w-4 h-4" />
              </div>
              <h3 className="text-xl font-semibold text-[#101014]">
                Permanent Hotel Links & Per-Room QR Tags
              </h3>
              <p className="text-sm text-[#202027]/75 leading-relaxed">
                Generate downloadable PNG and print-ready QR plaques for your entire property or
                individual rooms so room service requests pre-fill the guest’s suite number automatically.
              </p>
            </div>

            <div className="md:col-span-3 rounded-2xl border border-[#E7E4F0] bg-[#101014] text-white p-7 space-y-3">
              <div className="flex items-center justify-between text-xs font-medium text-[#B99AFF]">
                <span>02. Automatic Wi-Fi QR</span>
                <Wifi className="w-4 h-4" />
              </div>
              <h3 className="text-xl font-semibold">
                One-Tap Password Copy & Camera Auto-Connect
              </h3>
              <p className="text-sm text-white/75 leading-relaxed">
                Update your SSID or password anytime in the dashboard and KAVRA immediately
                regenerates a scannable WPA/WPA2 Wi-Fi QR code ready to print or display on screen.
              </p>
            </div>

            <div className="md:col-span-2 rounded-2xl border border-[#E7E4F0] bg-[#F7F6FA] p-6 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-medium text-[#7138D8]">
                <span>03. Live Request Desk</span>
                <Bell className="w-4 h-4" />
              </div>
              <h3 className="text-lg font-semibold text-[#101014]">Housekeeping & Concierge</h3>
              <p className="text-sm text-[#202027]/75 leading-relaxed">
                Receive towel, pillow, cleaning, and maintenance tickets in real time and track status
                from New to Completed.
              </p>
            </div>

            <div className="md:col-span-2 rounded-2xl border border-[#E7E4F0] bg-[#F7F6FA] p-6 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-medium text-[#7138D8]">
                <span>04. Digital Restaurant</span>
                <UtensilsCrossed className="w-4 h-4" />
              </div>
              <h3 className="text-lg font-semibold text-[#101014]">Visual Menu & Suite Ordering</h3>
              <p className="text-sm text-[#202027]/75 leading-relaxed">
                Showcase categorized culinary dishes with pricing, photography, and instant room tray
                submission.
              </p>
            </div>

            <div className="md:col-span-2 rounded-2xl border border-[#E7E4F0] bg-[#F7F6FA] p-6 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-medium text-[#7138D8]">
                <span>05. Multilingual RTL</span>
                <Smartphone className="w-4 h-4" />
              </div>
              <h3 className="text-lg font-semibold text-[#101014]">English, French & Arabic</h3>
              <p className="text-sm text-[#202027]/75 leading-relaxed">
                Seamless switching with native right-to-left typography so international travelers
                feel welcomed immediately.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* About KAVRA Section */}
      <section id="about" className="py-20 bg-[#F7F6FA] border-y border-[#ECE9F4]">
        <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6">
            <div className="rounded-3xl overflow-hidden border border-[#E7E4F0] bg-white">
              <img
                src="/src/assets/images/royal_palace_cover_1797177953405.jpg"
                alt="Luxury suite terrace overlooking palm gardens and mountains"
                referrerPolicy="no-referrer"
                className="w-full h-80 sm:h-96 object-cover"
              />
            </div>
          </div>
          <div className="lg:col-span-6 space-y-5">
            <p className="text-sm font-medium text-[#7138D8]">{t.aboutKicker}</p>
            <h2 className="text-3xl font-semibold tracking-tight text-[#101014]">
              {t.aboutTitle}
            </h2>
            <p className="text-[#202027]/75 leading-relaxed">
              Travelers shouldn’t have to download an app just to check breakfast hours, connect to
              Wi-Fi, or ask for fresh towels. KAVRA bridges warm human hospitality with calm,
              frictionless technology.
            </p>
            <p className="text-[#202027]/75 leading-relaxed">
              Each property receives an isolated digital workspace, instant QR provisioning,
              structured feedback collection, and centralized team visibility—helping boutique owners
              and luxury operations deliver memorable stays from arrival to checkout.
            </p>
            <div className="pt-2 grid grid-cols-2 gap-4 border-t border-[#E2DFEC]">
              <div className="pt-4">
                <div className="text-sm font-semibold text-[#101014]">Zero App Downloads</div>
                <div className="text-xs text-[#202027]/65 mt-0.5">
                  Works natively in iOS & Android mobile browsers
                </div>
              </div>
              <div className="pt-4">
                <div className="text-sm font-semibold text-[#101014]">Isolated Multi-Tenant Data</div>
                <div className="text-xs text-[#202027]/65 mt-0.5">
                  Each property accesses strictly its own records
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 lg:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-2xl space-y-3 mb-12">
            <p className="text-sm font-medium text-[#7138D8]">{t.pricingKicker}</p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#101014]">
              {t.pricingTitle}
            </h2>
            <p className="text-sm text-[#202027]/70">
              Preview subscription tiers below. Plans can be customized live from the KAVRA Super
              Admin dashboard (no real payments are processed in this prototype).
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-6 items-stretch">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className={`rounded-2xl p-7 flex flex-col justify-between border ${
                  plan.highlighted
                    ? 'bg-[#101014] text-white border-[#101014]'
                    : 'bg-white text-[#101014] border-[#E7E4F0]'
                }`}
              >
                <div>
                  <div className="text-xs font-medium text-[#B99AFF] mb-1">
                    {plan.audience}
                  </div>
                  <h3 className="text-2xl font-semibold">{plan.name}</h3>
                  <div className="mt-4 flex items-baseline gap-1.5 tabular-nums">
                    <span className="text-4xl font-semibold">${plan.monthlyPrice}</span>
                    <span className={plan.highlighted ? 'text-white/60 text-sm' : 'text-[#202027]/60 text-sm'}>
                      / month
                    </span>
                  </div>
                  <p className={`mt-3 text-sm leading-relaxed ${plan.highlighted ? 'text-white/75' : 'text-[#202027]/70'}`}>
                    {plan.description}
                  </p>

                  <div
                    className={`mt-6 pt-5 border-t space-y-2 text-xs ${
                      plan.highlighted ? 'border-white/15 text-white/80' : 'border-[#ECE9F4] text-[#202027]/80'
                    }`}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="opacity-70">Capacity</span>
                      <span className="font-medium tabular-nums">{plan.limits.rooms}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="opacity-70">QR Codes</span>
                      <span className="font-medium">{plan.limits.qrCodes}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="opacity-70">Languages</span>
                      <span className="font-medium">{plan.limits.languages}</span>
                    </div>
                  </div>

                  <ul className="mt-6 space-y-2.5">
                    {plan.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm">
                        <Check className="w-4 h-4 text-[#7138D8] shrink-0 mt-0.5" />
                        <span className={plan.highlighted ? 'text-white/85' : 'text-[#202027]/85'}>
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectPlan(plan.name)}
                  className={`mt-8 w-full py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    plan.highlighted
                      ? 'bg-[#7138D8] text-white hover:bg-[#5E2BC0]'
                      : 'bg-[#F7F6FA] text-[#101014] hover:bg-[#101014] hover:text-white'
                  }`}
                >
                  Request {plan.name} Demo
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact / Hotel Onboarding Form */}
      <section id="contact" className="py-20 bg-[#F7F6FA] border-t border-[#ECE9F4]">
        <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-sm font-medium text-[#7138D8]">{t.contactKicker}</p>
            <h2 className="text-3xl font-semibold tracking-tight text-[#101014]">
              {t.contactTitle}
            </h2>
            <p className="text-sm text-[#202027]/75 leading-relaxed">
              Submit your property details to request onboarding or create a new hotel workspace
              instantly in our self-serve portal.
            </p>
            <div className="pt-4 space-y-3 text-sm text-[#202027]/80">
              <div className="flex items-center gap-3">
                <ShieldCheck className="w-4 h-4 text-[#7138D8]" />
                <span>Dedicated multi-tenant isolation per hotel</span>
              </div>
              <div className="flex items-center gap-3">
                <QrCode className="w-4 h-4 text-[#7138D8]" />
                <span>Ready-to-print QR plaques generated in seconds</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form
              onSubmit={handleInquirySubmit}
              className="rounded-2xl bg-white border border-[#E7E4F0] p-7 space-y-5"
            >
              {submittedOk && (
                <div className="p-4 rounded-xl bg-[#7138D8]/10 border border-[#7138D8]/30 text-sm text-[#101014]">
                  Thank you. Your inquiry has been recorded and is now visible in the KAVRA Super
                  Admin queue.
                </div>
              )}
              {formError && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                    Hotel or Riad Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={hotelName}
                    onChange={(e) => setHotelName(e.target.value)}
                    placeholder="e.g. Riad Atlas Sanctuary"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                    Work Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="manager@hotel.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                    Phone / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+212 600 000 000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                    Number of Rooms
                  </label>
                  <select
                    value={roomCount}
                    onChange={(e) => setRoomCount(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm bg-white focus:outline-none focus:border-[#7138D8]"
                  >
                    <option value="1–10 rooms">1–10 rooms</option>
                    <option value="10–30 rooms">10–30 rooms</option>
                    <option value="30–100 rooms">30–100 rooms</option>
                    <option value="100+ rooms">100+ rooms</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                    Interested Plan
                  </label>
                  <select
                    value={planInterest}
                    onChange={(e) => setPlanInterest(e.target.value as PlanName)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm bg-white focus:outline-none focus:border-[#7138D8]"
                  >
                    <option value="Starter">Starter</option>
                    <option value="Professional">Professional</option>
                    <option value="Premium">Premium</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#202027]/75 mb-1.5">
                  Message
                </label>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us about your guest experience goals..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm focus:outline-none focus:border-[#7138D8]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <span className="text-xs text-[#202027]/60">
                  Or create a hotel workspace immediately via Hotel Portal.
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-3 rounded-xl text-sm font-semibold bg-[#7138D8] text-white hover:bg-[#5E2BC0] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {submitting ? '...' : t.submitInquiry}
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-[#101014] text-white py-12">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="space-y-2">
            <KavraLogo inverted />
            <p className="text-xs text-white/60">
              Smart Hospitality. Better Guest Experiences.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-white/75">
            <button
              type="button"
              onClick={() => onOpenGuestDemo('royal-palace')}
              className="hover:text-[#B99AFF] transition-colors cursor-pointer"
            >
              {t.navDemo}
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('hotel')}
              className="hover:text-[#B99AFF] transition-colors cursor-pointer"
            >
              {t.navCta}
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('super_admin')}
              className="hover:text-[#B99AFF] transition-colors cursor-pointer"
            >
              KAVRA Super Admin
            </button>
            <div className="flex items-center gap-1.5 border-l border-white/15 pl-4">
              {(['en', 'fr', 'ar'] as LanguageCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeLang(code)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                    lang === code ? 'bg-[#7138D8] text-white' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
