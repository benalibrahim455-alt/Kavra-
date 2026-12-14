import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  createSessionToken,
  hashPassword,
  requireAuth,
  requireHotelAdmin,
  requireSuperAdmin,
  timingSafeEqualStr,
  toSafeUser,
  verifyPassword,
  verifySessionToken,
  type AuthenticatedRequest,
} from './src/server/auth.ts';
import { broadcastHotelEvent, getStore, persistStore, registerSseClient } from './src/server/store.ts';
import type {
  ContactInquiry,
  GuestFeedback,
  GuestRequest,
  Hotel,
  HotelService,
  LocalAttraction,
  LocalizedText,
  MenuItem,
  PlanName,
  RequestCategory,
  RequestStatus,
  Room,
  SpecialOffer,
  TransportationItem,
} from './src/types/kavra.ts';

const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

function safeUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/')) return trimmed;
  if (trimmed.length <= 1_800_000 && SAFE_DATA_IMAGE_RE.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {
    return '';
  }
  return '';
}

function cleanStr(value: unknown, maxLen = 400): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function cleanLocalized(value: unknown, fallback = ''): LocalizedText {
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const en = cleanStr(obj.en, 800) || fallback;
    const fr = cleanStr(obj.fr, 800) || en;
    const ar = cleanStr(obj.ar, 800) || en;
    return { en, fr, ar };
  }
  const str = cleanStr(value, 800) || fallback;
  return { en: str, fr: str, ar: str };
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

const VALID_PLANS: PlanName[] = ['Starter', 'Professional', 'Premium'];
const VALID_REQUEST_STATUSES: RequestStatus[] = ['New', 'Pending', 'In Progress', 'Completed', 'Cancelled'];
const VALID_CATEGORIES: RequestCategory[] = [
  'housekeeping',
  'maintenance',
  'room_service',
  'concierge',
  'restaurant_order',
];

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  // Initialize store on boot
  getStore();

  // ---------------- PUBLIC MARKETING & BOOTSTRAP ----------------

  app.get('/api/public/plans', (_req, res) => {
    const store = getStore();
    res.json({ plans: store.pricingPlans });
  });

  app.post('/api/public/inquiries', (req, res) => {
    const store = getStore();
    const hotelName = cleanStr(req.body?.hotelName, 120);
    const contactName = cleanStr(req.body?.contactName, 120);
    const email = cleanStr(req.body?.email, 160);
    const phone = cleanStr(req.body?.phone, 40);
    const roomCount = cleanStr(req.body?.roomCount, 40) || '10-25 rooms';
    const planInterest: PlanName = VALID_PLANS.includes(req.body?.planInterest)
      ? req.body.planInterest
      : 'Professional';
    const message = cleanStr(req.body?.message, 1200);

    if (!hotelName || !contactName || !email || !email.includes('@')) {
      res.status(400).json({ error: 'Please provide your hotel name, contact name, and a valid email address.' });
      return;
    }

    const inquiry: ContactInquiry = {
      id: `inq_${crypto.randomUUID().slice(0, 8)}`,
      hotelName,
      contactName,
      email,
      phone,
      roomCount,
      planInterest,
      message,
      status: 'New',
      createdAt: new Date().toISOString(),
    };

    store.inquiries.unshift(inquiry);
    persistStore();
    res.status(201).json({ inquiry });
  });

  // ---------------- PUBLIC GUEST CONCIERGE ----------------

  app.get('/api/public/hotels/:slug', (req, res) => {
    const store = getStore();
    const slug = cleanStr(req.params.slug, 80).toLowerCase();
    const hotel = store.hotels.find((h) => h.slug.toLowerCase() === slug);
    if (!hotel) {
      res.status(404).json({ error: 'Hotel property not found' });
      return;
    }
    if (hotel.status === 'suspended') {
      res.status(403).json({ error: 'This hotel digital guide is currently unavailable.', suspended: true, hotelName: hotel.name });
      return;
    }

    // Track page view / QR scan
    hotel.pageViews += 1;
    if (req.query.qr === '1' || req.query.room) {
      hotel.qrScans += 1;
    }
    persistStore();

    const wifi = store.wifiSettings.find((w) => w.hotelId === hotel.id) || {
      hotelId: hotel.id,
      ssid: `${hotel.name.replace(/\s+/g, '_')}_Guest`,
      password: '',
      encryption: 'WPA' as const,
      hidden: false,
      instructions: {
        en: 'Connect using the network credentials above.',
        fr: 'Connectez-vous avec les identifiants ci-dessus.',
        ar: 'اتصل باستخدام بيانات الشبكة أعلاه.',
      },
      updatedAt: hotel.createdAt,
    };

    const rooms = store.rooms
      .filter((r) => r.hotelId === hotel.id)
      .map((r) => ({ id: r.id, number: r.number, floor: r.floor, type: r.type }));
    const services = store.services
      .filter((s) => s.hotelId === hotel.id && s.enabled)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const menuCategories = store.menuCategories
      .filter((c) => c.hotelId === hotel.id)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const menuItems = store.menuItems.filter((m) => m.hotelId === hotel.id && m.active);
    const transportation = store.transportation.filter((t) => t.hotelId === hotel.id);
    const attractions = store.attractions.filter((a) => a.hotelId === hotel.id);
    const offers = store.offers.filter((o) => o.hotelId === hotel.id && o.active);
    const hotelFeedback = store.feedback.filter((f) => f.hotelId === hotel.id);
    const averageOverall =
      hotelFeedback.length > 0
        ? Number((hotelFeedback.reduce((acc, f) => acc + f.overallRating, 0) / hotelFeedback.length).toFixed(1))
        : 5.0;

    res.json({
      hotel,
      wifi,
      rooms,
      services,
      menuCategories,
      menuItems,
      transportation,
      attractions,
      offers,
      feedbackSummary: {
        count: hotelFeedback.length,
        averageOverall,
      },
    });
  });

  app.post('/api/public/hotels/:slug/requests', (req, res) => {
    const store = getStore();
    const slug = cleanStr(req.params.slug, 80).toLowerCase();
    const hotel = store.hotels.find((h) => h.slug.toLowerCase() === slug);
    if (!hotel || hotel.status !== 'active') {
      res.status(404).json({ error: 'Hotel not found or inactive' });
      return;
    }

    const roomNumber = cleanStr(req.body?.roomNumber, 20);
    const requestType = cleanStr(req.body?.requestType, 80);
    const category: RequestCategory = VALID_CATEGORIES.includes(req.body?.category)
      ? req.body.category
      : 'housekeeping';
    const message = cleanStr(req.body?.message, 600);
    const itemsSummary = cleanStr(req.body?.itemsSummary, 400);
    const totalAmount =
      typeof req.body?.totalAmount === 'number' && Number.isFinite(req.body.totalAmount) && req.body.totalAmount >= 0
        ? Math.round(req.body.totalAmount * 100) / 100
        : undefined;

    if (!roomNumber || !requestType) {
      res.status(400).json({ error: 'Room number and request type are required.' });
      return;
    }

    const now = new Date().toISOString();
    const created: GuestRequest = {
      id: `req_${crypto.randomUUID().slice(0, 8)}`,
      hotelId: hotel.id,
      roomNumber,
      requestType,
      category,
      message,
      itemsSummary: itemsSummary || undefined,
      totalAmount,
      status: 'New',
      createdAt: now,
      updatedAt: now,
    };

    store.requests.unshift(created);
    persistStore();
    broadcastHotelEvent(hotel.id, 'request_created', created);
    res.status(201).json({ request: created });
  });

  app.post('/api/public/hotels/:slug/feedback', (req, res) => {
    const store = getStore();
    const slug = cleanStr(req.params.slug, 80).toLowerCase();
    const hotel = store.hotels.find((h) => h.slug.toLowerCase() === slug);
    if (!hotel || hotel.status !== 'active') {
      res.status(404).json({ error: 'Hotel not found or inactive' });
      return;
    }

    const clampRating = (v: unknown) => {
      const n = Number(v);
      if (!Number.isFinite(n)) return 5;
      return Math.min(5, Math.max(1, Math.round(n)));
    };

    const roomNumber = cleanStr(req.body?.roomNumber, 20) || 'Guest';
    const guestName = cleanStr(req.body?.guestName, 80) || 'Verified Guest';
    const comment = cleanStr(req.body?.comment, 1000);
    const overallRating = clampRating(req.body?.overallRating);
    const cleanlinessRating = clampRating(req.body?.cleanlinessRating);
    const staffRating = clampRating(req.body?.staffRating);
    const restaurantRating = clampRating(req.body?.restaurantRating);

    if (!comment) {
      res.status(400).json({ error: 'Please share a short comment about your stay.' });
      return;
    }

    const entry: GuestFeedback = {
      id: `fb_${crypto.randomUUID().slice(0, 8)}`,
      hotelId: hotel.id,
      roomNumber,
      guestName,
      overallRating,
      cleanlinessRating,
      staffRating,
      restaurantRating,
      comment,
      createdAt: new Date().toISOString(),
    };

    store.feedback.unshift(entry);
    persistStore();
    broadcastHotelEvent(hotel.id, 'feedback_created', entry);
    res.status(201).json({ feedback: entry });
  });

  // ---------------- AUTHENTICATION ----------------

  app.get('/api/auth/bootstrap-status', (_req, res) => {
    const store = getStore();
    const demoUser = store.users.find((u) => u.id === 'user_royal_admin');
    const superUser = store.users.find((u) => u.id === 'user_super_admin');
    const demoEnvSet = Boolean(process.env.KAVRA_DEMO_ADMIN_PASSCODE?.trim());
    const superEnvSet = Boolean(process.env.KAVRA_SUPER_ADMIN_PASSCODE?.trim());

    res.json({
      demoAdminClaimed: demoEnvSet || Boolean(demoUser?.passwordHash),
      superAdminClaimed: superEnvSet || Boolean(superUser?.passwordHash),
      demoEmail: demoUser?.email || 'concierge@royalpalace.ma',
      superAdminEmail: superUser?.email || 'admin@kavra.io',
    });
  });

  app.post('/api/auth/claim-demo', (req, res) => {
    const store = getStore();
    const demoUser = store.users.find((u) => u.id === 'user_royal_admin');
    if (!demoUser) {
      res.status(404).json({ error: 'Demo hotel administrator record missing' });
      return;
    }
    if (process.env.KAVRA_DEMO_ADMIN_PASSCODE?.trim() || demoUser.passwordHash) {
      res.status(409).json({ error: 'Demo hotel administrator password has already been claimed. Please sign in.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 6) {
      res.status(400).json({ error: 'Choose a password of at least 6 characters.' });
      return;
    }
    demoUser.passwordHash = hashPassword(password);
    persistStore();
    const token = createSessionToken(demoUser);
    res.json({ token, user: toSafeUser(demoUser) });
  });

  app.post('/api/auth/claim-superadmin', (req, res) => {
    const store = getStore();
    const superUser = store.users.find((u) => u.id === 'user_super_admin');
    if (!superUser) {
      res.status(404).json({ error: 'Super admin record missing' });
      return;
    }
    if (process.env.KAVRA_SUPER_ADMIN_PASSCODE?.trim() || superUser.passwordHash) {
      res.status(409).json({ error: 'Super Admin password has already been claimed. Please sign in.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8) {
      res.status(400).json({ error: 'Choose a Super Admin password of at least 8 characters.' });
      return;
    }
    superUser.passwordHash = hashPassword(password);
    persistStore();
    const token = createSessionToken(superUser);
    res.json({ token, user: toSafeUser(superUser) });
  });

  app.post('/api/auth/login', (req, res) => {
    const store = getStore();
    const email = cleanStr(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = store.users.find((u) => u.email.toLowerCase() === email);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    // Check env override passcodes first for admin / demo accounts
    let valid = false;
    if (user.id === 'user_super_admin' && process.env.KAVRA_SUPER_ADMIN_PASSCODE?.trim()) {
      valid = timingSafeEqualStr(password, process.env.KAVRA_SUPER_ADMIN_PASSCODE.trim());
    } else if (user.id === 'user_royal_admin' && process.env.KAVRA_DEMO_ADMIN_PASSCODE?.trim()) {
      valid = timingSafeEqualStr(password, process.env.KAVRA_DEMO_ADMIN_PASSCODE.trim());
    } else if (user.passwordHash) {
      valid = verifyPassword(password, user.passwordHash);
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (user.role === 'hotel_admin' && user.hotelId) {
      const hotel = store.hotels.find((h) => h.id === user.hotelId);
      if (hotel && hotel.status === 'suspended') {
        res.status(403).json({ error: 'This hotel account is currently suspended. Contact KAVRA support.' });
        return;
      }
    }

    const token = createSessionToken(user);
    res.json({ token, user: toSafeUser(user) });
  });

  app.post('/api/auth/register-hotel', (req, res) => {
    const store = getStore();
    const hotelName = cleanStr(req.body?.hotelName, 120);
    const location = cleanStr(req.body?.location, 120);
    const ownerName = cleanStr(req.body?.ownerName, 120);
    const email = cleanStr(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const plan: PlanName = VALID_PLANS.includes(req.body?.plan) ? req.body.plan : 'Starter';

    if (!hotelName || !location || !ownerName || !email.includes('@') || password.length < 6) {
      res.status(400).json({ error: 'Provide hotel name, location, your name, valid email, and password (6+ chars).' });
      return;
    }

    if (store.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    let baseSlug = slugify(hotelName) || `hotel-${crypto.randomBytes(2).toString('hex')}`;
    if (store.hotels.some((h) => h.slug === baseSlug)) {
      baseSlug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const now = new Date().toISOString();
    const hotelId = `hotel_${crypto.randomUUID().slice(0, 8)}`;
    const userId = `user_${crypto.randomUUID().slice(0, 8)}`;

    const newHotel: Hotel = {
      id: hotelId,
      slug: baseSlug,
      name: hotelName,
      location,
      address: location,
      description: {
        en: `Welcome to ${hotelName} in ${location}.`,
        fr: `Bienvenue à ${hotelName} à ${location}.`,
        ar: `مرحباً بكم في ${hotelName} في ${location}.`,
      },
      welcomeMessage: {
        en: `Welcome to ${hotelName}. Scan, browse, and request services anytime.`,
        fr: `Bienvenue à ${hotelName}. Accédez à tous nos services en un geste.`,
        ar: `مرحباً بكم في ${hotelName}. جميع خدمات الفندق بين أيديكم.`,
      },
      logoText: hotelName
        .split(' ')
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('') || 'KV',
      logoImage: '',
      coverImage: '/src/assets/images/hero_luxury_riad_1797177953634.jpg',
      phone: '',
      whatsapp: '',
      email,
      emergencyContact: 'Reception Desk',
      checkInTime: '15:00',
      checkOutTime: '12:00',
      breakfastHours: '07:00 – 10:30',
      receptionHours: '24/7',
      facilities: ['High-Speed Wi-Fi', '24/7 Reception', 'Concierge Assistance'],
      status: 'active',
      plan,
      isDemo: false,
      pageViews: 0,
      qrScans: 0,
      createdAt: now,
    };

    const newUser = {
      id: userId,
      email,
      name: ownerName,
      role: 'hotel_admin' as const,
      hotelId,
      passwordHash: hashPassword(password),
      createdAt: now,
    };

    store.hotels.push(newHotel);
    store.users.push(newUser);
    store.wifiSettings.push({
      hotelId,
      ssid: `${hotelName.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 20)}_Guest`,
      password: 'WelcomeGuest2026',
      encryption: 'WPA',
      hidden: false,
      instructions: {
        en: 'Select our guest network and scan the Wi-Fi QR code or copy the password.',
        fr: 'Sélectionnez notre réseau invité et scannez le QR code Wi-Fi.',
        ar: 'اختر شبكة الضيوف وامسح رمز QR للاتصال الفوري.',
      },
      updatedAt: now,
    });

    // Seed 5 starter rooms & core services
    for (let i = 1; i <= 5; i++) {
      store.rooms.push({
        id: `room_${hotelId}_${i}`,
        hotelId,
        number: `10${i}`,
        floor: '1st Floor',
        type: 'Standard Suite',
        status: 'available',
        createdAt: now,
      });
    }

    const coreServices: Array<Omit<HotelService, 'id' | 'hotelId'>> = [
      {
        key: 'info',
        title: { en: 'Hotel Information', fr: 'Informations Hôtel', ar: 'معلومات الفندق' },
        description: { en: 'Check-in, breakfast & property details.', fr: 'Horaires et détails de l’établissement.', ar: 'مواعيد الدخول والإفطار والمرافق.' },
        icon: 'Building2',
        imageUrl: '',
        enabled: true,
        sortOrder: 1,
      },
      {
        key: 'wifi',
        title: { en: 'Wi-Fi Access', fr: 'Accès Wi-Fi', ar: 'شبكة الواي فاي' },
        description: { en: 'Copy password or scan Wi-Fi QR.', fr: 'Copier le mot de passe ou scanner le QR.', ar: 'نسخ كلمة المرور أو مسح الرمز.' },
        icon: 'Wifi',
        imageUrl: '',
        enabled: true,
        sortOrder: 2,
      },
      {
        key: 'room_service',
        title: { en: 'Room Requests', fr: 'Services en Chambre', ar: 'طلبات الغرفة' },
        description: { en: 'Towels, housekeeping & maintenance.', fr: 'Serviettes, ménage et maintenance.', ar: 'مناشف، تنظيف وصيانة.' },
        icon: 'Bell',
        imageUrl: '',
        enabled: true,
        sortOrder: 3,
      },
      {
        key: 'restaurant',
        title: { en: 'Restaurant & Dining', fr: 'Restaurant & Menu', ar: 'المطعم' },
        description: { en: 'Digital menu & room ordering.', fr: 'Carte digitale et commande en chambre.', ar: 'قائمة الطعام والطلب للغرفة.' },
        icon: 'UtensilsCrossed',
        imageUrl: '',
        enabled: true,
        sortOrder: 4,
      },
      {
        key: 'feedback',
        title: { en: 'Guest Feedback', fr: 'Votre Avis', ar: 'تقييم الإقامة' },
        description: { en: 'Rate your stay with us.', fr: 'Évaluez votre séjour.', ar: 'شاركنا تقييمك لإقامتك.' },
        icon: 'Star',
        imageUrl: '',
        enabled: true,
        sortOrder: 5,
      },
      {
        key: 'contact',
        title: { en: 'Contact Reception', fr: 'Contacter la Réception', ar: 'التواصل مع الاستقبال' },
        description: { en: 'Direct reception & emergency contacts.', fr: 'Réception directe et urgences.', ar: 'التواصل المباشر مع الاستقبال.' },
        icon: 'PhoneCall',
        imageUrl: '',
        enabled: true,
        sortOrder: 6,
      },
    ];

    coreServices.forEach((svc) => {
      store.services.push({
        id: `svc_${hotelId}_${svc.key}`,
        hotelId,
        ...svc,
      });
    });

    persistStore();
    const token = createSessionToken(newUser);
    res.status(201).json({ token, user: toSafeUser(newUser), hotel: newHotel });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const email = cleanStr(req.body?.email, 160).toLowerCase();
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Please enter a valid account email.' });
      return;
    }
    res.json({
      sent: false,
      message:
        'Automated email delivery is not configured in this preview environment. Contact the KAVRA Super Admin to reset your hotel administrator password.',
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const user = store.users.find((u) => u.id === req.session!.uid);
    if (!user) {
      res.status(401).json({ error: 'Account not found' });
      return;
    }
    res.json({ user: toSafeUser(user) });
  });

  // ---------------- HOTEL ADMIN DASHBOARD ROUTES ----------------

  // Real-time SSE stream for hotel admin requests & feedback
  app.get('/api/admin/hotels/:hotelId/events', (req, res) => {
    const token = cleanStr(req.query.token, 1000);
    const session = verifySessionToken(token);
    if (!session) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (session.role !== 'super_admin' && session.hotelId !== req.params.hotelId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    res.write('event: connected\ndata: {"ok":true}\n\n');

    const cleanup = registerSseClient(req.params.hotelId, res);
    req.on('close', cleanup);
  });

  app.get('/api/admin/hotels/:hotelId/workspace', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const hotelId = req.params.hotelId;
    const hotel = store.hotels.find((h) => h.id === hotelId);
    if (!hotel) {
      res.status(404).json({ error: 'Hotel not found' });
      return;
    }

    res.json({
      hotel,
      wifi: store.wifiSettings.find((w) => w.hotelId === hotelId),
      rooms: store.rooms.filter((r) => r.hotelId === hotelId),
      services: store.services.filter((s) => s.hotelId === hotelId).sort((a, b) => a.sortOrder - b.sortOrder),
      menuCategories: store.menuCategories
        .filter((c) => c.hotelId === hotelId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
      menuItems: store.menuItems.filter((m) => m.hotelId === hotelId),
      transportation: store.transportation.filter((t) => t.hotelId === hotelId),
      attractions: store.attractions.filter((a) => a.hotelId === hotelId),
      offers: store.offers.filter((o) => o.hotelId === hotelId),
      requests: store.requests.filter((r) => r.hotelId === hotelId),
      feedback: store.feedback.filter((f) => f.hotelId === hotelId),
    });
  });

  app.patch('/api/admin/hotels/:hotelId/info', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const hotel = store.hotels.find((h) => h.id === req.params.hotelId);
    if (!hotel) {
      res.status(404).json({ error: 'Hotel not found' });
      return;
    }

    const b = req.body || {};
    if (b.name !== undefined) hotel.name = cleanStr(b.name, 120) || hotel.name;
    if (b.location !== undefined) hotel.location = cleanStr(b.location, 120) || hotel.location;
    if (b.address !== undefined) hotel.address = cleanStr(b.address, 250);
    if (b.description !== undefined) hotel.description = cleanLocalized(b.description, hotel.description.en);
    if (b.welcomeMessage !== undefined) hotel.welcomeMessage = cleanLocalized(b.welcomeMessage, hotel.welcomeMessage.en);
    if (b.logoText !== undefined) hotel.logoText = cleanStr(b.logoText, 6) || hotel.logoText;
    if (b.logoImage !== undefined) hotel.logoImage = safeUrl(b.logoImage);
    if (b.coverImage !== undefined) {
      const nextCover = safeUrl(b.coverImage);
      if (nextCover) hotel.coverImage = nextCover;
    }
    if (b.phone !== undefined) hotel.phone = cleanStr(b.phone, 40);
    if (b.whatsapp !== undefined) hotel.whatsapp = cleanStr(b.whatsapp, 40).replace(/[^0-9]/g, '');
    if (b.email !== undefined) hotel.email = cleanStr(b.email, 160);
    if (b.emergencyContact !== undefined) hotel.emergencyContact = cleanStr(b.emergencyContact, 120);
    if (b.checkInTime !== undefined) hotel.checkInTime = cleanStr(b.checkInTime, 40);
    if (b.checkOutTime !== undefined) hotel.checkOutTime = cleanStr(b.checkOutTime, 40);
    if (b.breakfastHours !== undefined) hotel.breakfastHours = cleanStr(b.breakfastHours, 60);
    if (b.receptionHours !== undefined) hotel.receptionHours = cleanStr(b.receptionHours, 60);
    if (Array.isArray(b.facilities)) {
      hotel.facilities = b.facilities
        .map((f: unknown) => cleanStr(f, 80))
        .filter(Boolean)
        .slice(0, 20);
    }

    persistStore();
    res.json({ hotel });
  });

  app.put('/api/admin/hotels/:hotelId/wifi', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const hotelId = req.params.hotelId;
    const ssid = cleanStr(req.body?.ssid, 64);
    const password = typeof req.body?.password === 'string' ? req.body.password.slice(0, 64) : '';
    const encryption = ['WPA', 'WEP', 'nopass'].includes(req.body?.encryption)
      ? (req.body.encryption as 'WPA' | 'WEP' | 'nopass')
      : 'WPA';
    const hidden = Boolean(req.body?.hidden);
    const instructions = cleanLocalized(req.body?.instructions);

    if (!ssid) {
      res.status(400).json({ error: 'Wi-Fi network name (SSID) is required.' });
      return;
    }

    const now = new Date().toISOString();
    let wifi = store.wifiSettings.find((w) => w.hotelId === hotelId);
    if (!wifi) {
      wifi = { hotelId, ssid, password, encryption, hidden, instructions, updatedAt: now };
      store.wifiSettings.push(wifi);
    } else {
      wifi.ssid = ssid;
      wifi.password = password;
      wifi.encryption = encryption;
      wifi.hidden = hidden;
      if (req.body?.instructions) wifi.instructions = instructions;
      wifi.updatedAt = now;
    }

    persistStore();
    res.json({ wifi });
  });

  // Rooms CRUD
  app.post('/api/admin/hotels/:hotelId/rooms', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const hotelId = req.params.hotelId;
    const number = cleanStr(req.body?.number, 20);
    const floor = cleanStr(req.body?.floor, 40) || '1st Floor';
    const type = cleanStr(req.body?.type, 80) || 'Deluxe Room';
    const status = ['available', 'occupied', 'cleaning'].includes(req.body?.status)
      ? req.body.status
      : 'available';

    if (!number) {
      res.status(400).json({ error: 'Room number is required.' });
      return;
    }
    if (store.rooms.some((r) => r.hotelId === hotelId && r.number.toLowerCase() === number.toLowerCase())) {
      res.status(409).json({ error: `Room ${number} already exists.` });
      return;
    }

    const room: Room = {
      id: `room_${crypto.randomUUID().slice(0, 8)}`,
      hotelId,
      number,
      floor,
      type,
      status,
      createdAt: new Date().toISOString(),
    };
    store.rooms.push(room);
    persistStore();
    res.status(201).json({ room });
  });

  app.patch('/api/admin/hotels/:hotelId/rooms/:roomId', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const room = store.rooms.find((r) => r.id === req.params.roomId && r.hotelId === req.params.hotelId);
    if (!room) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    if (req.body?.number !== undefined) room.number = cleanStr(req.body.number, 20) || room.number;
    if (req.body?.floor !== undefined) room.floor = cleanStr(req.body.floor, 40) || room.floor;
    if (req.body?.type !== undefined) room.type = cleanStr(req.body.type, 80) || room.type;
    if (['available', 'occupied', 'cleaning'].includes(req.body?.status)) room.status = req.body.status;
    persistStore();
    res.json({ room });
  });

  app.delete('/api/admin/hotels/:hotelId/rooms/:roomId', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const idx = store.rooms.findIndex((r) => r.id === req.params.roomId && r.hotelId === req.params.hotelId);
    if (idx === -1) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    store.rooms.splice(idx, 1);
    persistStore();
    res.json({ deleted: true });
  });

  // Services CRUD
  app.post('/api/admin/hotels/:hotelId/services', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const hotelId = req.params.hotelId;
    const title = cleanLocalized(req.body?.title);
    const description = cleanLocalized(req.body?.description);
    if (!title.en) {
      res.status(400).json({ error: 'Service title is required.' });
      return;
    }
    const existingCount = store.services.filter((s) => s.hotelId === hotelId).length;
    const svc: HotelService = {
      id: `svc_${crypto.randomUUID().slice(0, 8)}`,
      hotelId,
      key: slugify(title.en) || `custom_${existingCount + 1}`,
      title,
      description,
      icon: cleanStr(req.body?.icon, 40) || 'Sparkles',
      imageUrl: safeUrl(req.body?.imageUrl),
      enabled: req.body?.enabled !== false,
      sortOrder: existingCount + 1,
    };
    store.services.push(svc);
    persistStore();
    res.status(201).json({ service: svc });
  });

  app.patch('/api/admin/hotels/:hotelId/services/:serviceId', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const svc = store.services.find((s) => s.id === req.params.serviceId && s.hotelId === req.params.hotelId);
    if (!svc) {
      res.status(404).json({ error: 'Service not found' });
      return;
    }
    if (req.body?.enabled !== undefined) svc.enabled = Boolean(req.body.enabled);
    if (req.body?.title !== undefined) svc.title = cleanLocalized(req.body.title, svc.title.en);
    if (req.body?.description !== undefined) svc.description = cleanLocalized(req.body.description, svc.description.en);
    if (req.body?.imageUrl !== undefined) svc.imageUrl = safeUrl(req.body.imageUrl);
    persistStore();
    res.json({ service: svc });
  });

  // Restaurant Menu CRUD
  app.post('/api/admin/hotels/:hotelId/menu-categories', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const hotelId = req.params.hotelId;
    const name = cleanLocalized(req.body?.name);
    if (!name.en) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    const cat = {
      id: `cat_${crypto.randomUUID().slice(0, 8)}`,
      hotelId,
      name,
      sortOrder: store.menuCategories.filter((c) => c.hotelId === hotelId).length + 1,
    };
    store.menuCategories.push(cat);
    persistStore();
    res.status(201).json({ category: cat });
  });

  app.patch('/api/admin/hotels/:hotelId/menu-categories/:catId', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const cat = store.menuCategories.find(
      (c) => c.id === req.params.catId && c.hotelId === req.params.hotelId,
    );
    if (!cat) {
      res.status(404).json({ error: 'Category not found' });
      return;
    }
    if (req.body?.name !== undefined) cat.name = cleanLocalized(req.body.name, cat.name.en);
    persistStore();
    res.json({ category: cat });
  });

  app.delete('/api/admin/hotels/:hotelId/menu-categories/:catId', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const idx = store.menuCategories.findIndex(
      (c) => c.id === req.params.catId && c.hotelId === req.params.hotelId,
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Category not found' });
      return;
    }
    store.menuCategories.splice(idx, 1);
    persistStore();
    res.json({ deleted: true });
  });

  // Transportation CRUD
  app.post('/api/admin/hotels/:hotelId/transportation', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const hotelId = req.params.hotelId;
    const title = cleanLocalized(req.body?.title);
    const description = cleanLocalized(req.body?.description);
    const type = ['taxi', 'airport_transfer', 'car_rental', 'shuttle'].includes(req.body?.type)
      ? (req.body.type as TransportationItem['type'])
      : 'taxi';
    if (!title.en) {
      res.status(400).json({ error: 'Transportation title is required.' });
      return;
    }
    const item: TransportationItem = {
      id: `tr_${crypto.randomUUID().slice(0, 8)}`,
      hotelId,
      type,
      title,
      description,
      contactPhone: cleanStr(req.body?.contactPhone, 40),
      whatsapp: cleanStr(req.body?.whatsapp, 40).replace(/[^0-9]/g, ''),
      priceNote: cleanStr(req.body?.priceNote, 60),
    };
    store.transportation.push(item);
    persistStore();
    res.status(201).json({ item });
  });

  app.delete('/api/admin/hotels/:hotelId/transportation/:trId', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const idx = store.transportation.findIndex(
      (t) => t.id === req.params.trId && t.hotelId === req.params.hotelId,
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Transportation item not found' });
      return;
    }
    store.transportation.splice(idx, 1);
    persistStore();
    res.json({ deleted: true });
  });

  // Local Attractions CRUD
  app.post('/api/admin/hotels/:hotelId/attractions', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const hotelId = req.params.hotelId;
    const name = cleanStr(req.body?.name, 120);
    const description = cleanLocalized(req.body?.description);
    const category = ['attraction', 'restaurant', 'cafe', 'shopping', 'activity'].includes(
      req.body?.category,
    )
      ? (req.body.category as LocalAttraction['category'])
      : 'attraction';
    if (!name) {
      res.status(400).json({ error: 'Place name is required.' });
      return;
    }
    const attraction: LocalAttraction = {
      id: `attr_${crypto.randomUUID().slice(0, 8)}`,
      hotelId,
      category,
      name,
      description,
      distance: cleanStr(req.body?.distance, 60) || '10 min drive',
      mapUrl:
        safeUrl(req.body?.mapUrl) ||
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}`,
      imageUrl:
        safeUrl(req.body?.imageUrl) ||
        '/src/assets/images/marrakech_medina_sunset_1797177953187.jpg',
    };
    store.attractions.push(attraction);
    persistStore();
    res.status(201).json({ attraction });
  });

  app.delete('/api/admin/hotels/:hotelId/attractions/:attrId', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const idx = store.attractions.findIndex(
      (a) => a.id === req.params.attrId && a.hotelId === req.params.hotelId,
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Place not found' });
      return;
    }
    store.attractions.splice(idx, 1);
    persistStore();
    res.json({ deleted: true });
  });

  app.post('/api/admin/hotels/:hotelId/menu-items', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const hotelId = req.params.hotelId;
    const name = cleanLocalized(req.body?.name);
    const description = cleanLocalized(req.body?.description);
    const categoryId = cleanStr(req.body?.categoryId, 80);
    const price = Number(req.body?.price);
    const currency = cleanStr(req.body?.currency, 10) || 'MAD';

    if (!name.en || !Number.isFinite(price) || price < 0) {
      res.status(400).json({ error: 'Menu item name and valid price are required.' });
      return;
    }

    let resolvedCategoryId = categoryId;
    if (!resolvedCategoryId) {
      const firstCat = store.menuCategories.find((c) => c.hotelId === hotelId);
      if (firstCat) {
        resolvedCategoryId = firstCat.id;
      } else {
        const defaultCat = {
          id: `cat_${crypto.randomUUID().slice(0, 8)}`,
          hotelId,
          name: { en: 'Dining Menu', fr: 'Carte du Restaurant', ar: 'قائمة الطعام' },
          sortOrder: 1,
        };
        store.menuCategories.push(defaultCat);
        resolvedCategoryId = defaultCat.id;
      }
    }

    const item: MenuItem = {
      id: `menu_${crypto.randomUUID().slice(0, 8)}`,
      hotelId,
      categoryId: resolvedCategoryId,
      name,
      description,
      price: Math.round(price * 100) / 100,
      currency,
      imageUrl: safeUrl(req.body?.imageUrl) || '/src/assets/images/cuisine_tagine_gourmet_1797177953252.jpg',
      active: req.body?.active !== false,
    };
    store.menuItems.push(item);
    persistStore();
    res.status(201).json({ item });
  });

  app.patch('/api/admin/hotels/:hotelId/menu-items/:itemId', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const item = store.menuItems.find((m) => m.id === req.params.itemId && m.hotelId === req.params.hotelId);
    if (!item) {
      res.status(404).json({ error: 'Menu item not found' });
      return;
    }
    if (req.body?.name !== undefined) item.name = cleanLocalized(req.body.name, item.name.en);
    if (req.body?.description !== undefined) item.description = cleanLocalized(req.body.description, item.description.en);
    if (req.body?.price !== undefined && Number.isFinite(Number(req.body.price))) {
      item.price = Math.max(0, Math.round(Number(req.body.price) * 100) / 100);
    }
    if (req.body?.currency !== undefined) item.currency = cleanStr(req.body.currency, 10) || item.currency;
    if (req.body?.categoryId !== undefined) item.categoryId = cleanStr(req.body.categoryId, 80) || item.categoryId;
    if (req.body?.imageUrl !== undefined) {
      const nextImg = safeUrl(req.body.imageUrl);
      if (nextImg) item.imageUrl = nextImg;
    }
    if (req.body?.active !== undefined) item.active = Boolean(req.body.active);
    persistStore();
    res.json({ item });
  });

  app.delete('/api/admin/hotels/:hotelId/menu-items/:itemId', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const idx = store.menuItems.findIndex((m) => m.id === req.params.itemId && m.hotelId === req.params.hotelId);
    if (idx === -1) {
      res.status(404).json({ error: 'Menu item not found' });
      return;
    }
    store.menuItems.splice(idx, 1);
    persistStore();
    res.json({ deleted: true });
  });

  // Offers CRUD
  app.post('/api/admin/hotels/:hotelId/offers', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const hotelId = req.params.hotelId;
    const title = cleanLocalized(req.body?.title);
    const description = cleanLocalized(req.body?.description);
    const priceLabel = cleanStr(req.body?.priceLabel, 60);
    const validUntil = cleanStr(req.body?.validUntil, 30) || '2027-12-31';

    if (!title.en) {
      res.status(400).json({ error: 'Offer title is required.' });
      return;
    }

    const offer: SpecialOffer = {
      id: `offer_${crypto.randomUUID().slice(0, 8)}`,
      hotelId,
      title,
      description,
      priceLabel: priceLabel || 'Special Package',
      validUntil,
      imageUrl: safeUrl(req.body?.imageUrl) || '/src/assets/images/spa_hammam_sanctuary_1797177953269.jpg',
      active: req.body?.active !== false,
    };
    store.offers.push(offer);
    persistStore();
    res.status(201).json({ offer });
  });

  app.patch('/api/admin/hotels/:hotelId/offers/:offerId', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const offer = store.offers.find((o) => o.id === req.params.offerId && o.hotelId === req.params.hotelId);
    if (!offer) {
      res.status(404).json({ error: 'Offer not found' });
      return;
    }
    if (req.body?.title !== undefined) offer.title = cleanLocalized(req.body.title, offer.title.en);
    if (req.body?.description !== undefined) offer.description = cleanLocalized(req.body.description, offer.description.en);
    if (req.body?.priceLabel !== undefined) offer.priceLabel = cleanStr(req.body.priceLabel, 60) || offer.priceLabel;
    if (req.body?.validUntil !== undefined) offer.validUntil = cleanStr(req.body.validUntil, 30) || offer.validUntil;
    if (req.body?.active !== undefined) offer.active = Boolean(req.body.active);
    if (req.body?.imageUrl !== undefined) {
      const nextImg = safeUrl(req.body.imageUrl);
      if (nextImg) offer.imageUrl = nextImg;
    }
    persistStore();
    res.json({ offer });
  });

  app.delete('/api/admin/hotels/:hotelId/offers/:offerId', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const idx = store.offers.findIndex((o) => o.id === req.params.offerId && o.hotelId === req.params.hotelId);
    if (idx === -1) {
      res.status(404).json({ error: 'Offer not found' });
      return;
    }
    store.offers.splice(idx, 1);
    persistStore();
    res.json({ deleted: true });
  });

  // Guest Requests Management
  app.patch('/api/admin/hotels/:hotelId/requests/:requestId', requireHotelAdmin, (req: AuthenticatedRequest, res) => {
    const store = getStore();
    const guestReq = store.requests.find((r) => r.id === req.params.requestId && r.hotelId === req.params.hotelId);
    if (!guestReq) {
      res.status(404).json({ error: 'Request not found' });
      return;
    }
    const nextStatus = req.body?.status;
    if (!VALID_REQUEST_STATUSES.includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid status' });
      return;
    }
    guestReq.status = nextStatus;
    guestReq.updatedAt = new Date().toISOString();
    persistStore();
    broadcastHotelEvent(req.params.hotelId, 'request_updated', guestReq);
    res.json({ request: guestReq });
  });

  // ---------------- KAVRA SUPER ADMIN ROUTES ----------------

  app.get('/api/super-admin/overview', requireSuperAdmin, (_req, res) => {
    const store = getStore();
    const hotelAdmins = store.users.filter((u) => u.role === 'hotel_admin').map(toSafeUser);
    res.json({
      stats: {
        totalHotels: store.hotels.length,
        activeHotels: store.hotels.filter((h) => h.status === 'active').length,
        suspendedHotels: store.hotels.filter((h) => h.status === 'suspended').length,
        totalRequests: store.requests.length,
        totalRooms: store.rooms.length,
        totalFeedback: store.feedback.length,
        openInquiries: store.inquiries.filter((i) => i.status === 'New').length,
      },
      hotels: store.hotels.map((h) => ({
        ...h,
        requestCount: store.requests.filter((r) => r.hotelId === h.id).length,
        roomCount: store.rooms.filter((r) => r.hotelId === h.id).length,
        adminEmail: hotelAdmins.find((u) => u.hotelId === h.id)?.email || h.email,
      })),
      hotelAdmins,
      plans: store.pricingPlans,
      inquiries: store.inquiries,
    });
  });

  app.post('/api/super-admin/hotels', requireSuperAdmin, (req, res) => {
    const store = getStore();
    const hotelName = cleanStr(req.body?.name, 120);
    const location = cleanStr(req.body?.location, 120);
    const adminName = cleanStr(req.body?.adminName, 120) || 'Hotel Administrator';
    const adminEmail = cleanStr(req.body?.adminEmail, 160).toLowerCase();
    const adminPassword = typeof req.body?.adminPassword === 'string' ? req.body.adminPassword : '';
    const plan: PlanName = VALID_PLANS.includes(req.body?.plan) ? req.body.plan : 'Professional';

    if (!hotelName || !location || !adminEmail.includes('@') || adminPassword.length < 6) {
      res.status(400).json({ error: 'Provide hotel name, location, valid admin email, and password (6+ chars).' });
      return;
    }

    if (store.users.some((u) => u.email.toLowerCase() === adminEmail)) {
      res.status(409).json({ error: 'Administrator email is already registered.' });
      return;
    }

    let slug = slugify(req.body?.slug ? String(req.body.slug) : hotelName) || `hotel-${crypto.randomBytes(2).toString('hex')}`;
    if (store.hotels.some((h) => h.slug === slug)) {
      slug = `${slug}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const now = new Date().toISOString();
    const hotelId = `hotel_${crypto.randomUUID().slice(0, 8)}`;
    const newHotel: Hotel = {
      id: hotelId,
      slug,
      name: hotelName,
      location,
      address: location,
      description: {
        en: `Welcome to ${hotelName} in ${location}.`,
        fr: `Bienvenue à ${hotelName} à ${location}.`,
        ar: `مرحباً بكم في ${hotelName} في ${location}.`,
      },
      welcomeMessage: {
        en: `Welcome to ${hotelName}. Your digital hotel guide and concierge.`,
        fr: `Bienvenue à ${hotelName}. Votre guide digital de l’hôtel.`,
        ar: `مرحباً بكم في ${hotelName}. دليلكم الرقمي وخدمات الكونسيرج.`,
      },
      logoText: hotelName.slice(0, 2).toUpperCase(),
      logoImage: '',
      coverImage: '/src/assets/images/hero_luxury_riad_1797177953634.jpg',
      phone: cleanStr(req.body?.phone, 40),
      whatsapp: cleanStr(req.body?.whatsapp, 40),
      email: adminEmail,
      emergencyContact: 'Reception Desk',
      checkInTime: '15:00',
      checkOutTime: '12:00',
      breakfastHours: '07:00 – 10:30',
      receptionHours: '24/7',
      facilities: ['High-Speed Wi-Fi', '24/7 Reception'],
      status: 'active',
      plan,
      isDemo: false,
      pageViews: 0,
      qrScans: 0,
      createdAt: now,
    };

    const newAdmin = {
      id: `user_${crypto.randomUUID().slice(0, 8)}`,
      email: adminEmail,
      name: adminName,
      role: 'hotel_admin' as const,
      hotelId,
      passwordHash: hashPassword(adminPassword),
      createdAt: now,
    };

    store.hotels.push(newHotel);
    store.users.push(newAdmin);
    store.wifiSettings.push({
      hotelId,
      ssid: `${hotelName.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 20)}_Guest`,
      password: 'GuestWifi2026',
      encryption: 'WPA',
      hidden: false,
      instructions: {
        en: 'Scan the Wi-Fi QR code or copy the password to connect.',
        fr: 'Scannez le QR code Wi-Fi ou copiez le mot de passe.',
        ar: 'امسح رمز QR للواي فاي أو انسخ كلمة المرور للاتصال.',
      },
      updatedAt: now,
    });

    persistStore();
    res.status(201).json({ hotel: newHotel, admin: toSafeUser(newAdmin) });
  });

  app.patch('/api/super-admin/hotels/:hotelId', requireSuperAdmin, (req, res) => {
    const store = getStore();
    const hotel = store.hotels.find((h) => h.id === req.params.hotelId);
    if (!hotel) {
      res.status(404).json({ error: 'Hotel not found' });
      return;
    }
    if (req.body?.name !== undefined) hotel.name = cleanStr(req.body.name, 120) || hotel.name;
    if (req.body?.location !== undefined) hotel.location = cleanStr(req.body.location, 120) || hotel.location;
    if (req.body?.status === 'active' || req.body?.status === 'suspended') {
      hotel.status = req.body.status;
    }
    if (VALID_PLANS.includes(req.body?.plan)) {
      hotel.plan = req.body.plan;
    }
    persistStore();
    res.json({ hotel });
  });

  app.post('/api/super-admin/admins/:userId/reset-password', requireSuperAdmin, (req, res) => {
    const store = getStore();
    const admin = store.users.find((u) => u.id === req.params.userId && u.role === 'hotel_admin');
    if (!admin) {
      res.status(404).json({ error: 'Hotel administrator not found' });
      return;
    }
    const newPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    admin.passwordHash = hashPassword(newPassword);
    persistStore();
    res.json({ updated: true });
  });

  app.patch('/api/super-admin/plans/:planId', requireSuperAdmin, (req, res) => {
    const store = getStore();
    const plan = store.pricingPlans.find((p) => p.id === req.params.planId);
    if (!plan) {
      res.status(404).json({ error: 'Plan not found' });
      return;
    }
    if (req.body?.monthlyPrice !== undefined && Number.isFinite(Number(req.body.monthlyPrice))) {
      plan.monthlyPrice = Math.max(0, Math.round(Number(req.body.monthlyPrice)));
    }
    if (req.body?.audience !== undefined) plan.audience = cleanStr(req.body.audience, 120) || plan.audience;
    if (req.body?.description !== undefined) plan.description = cleanStr(req.body.description, 300) || plan.description;
    if (req.body?.highlighted !== undefined) plan.highlighted = Boolean(req.body.highlighted);
    if (Array.isArray(req.body?.features)) {
      plan.features = req.body.features.map((f: unknown) => cleanStr(f, 160)).filter(Boolean).slice(0, 10);
    }
    persistStore();
    res.json({ plan });
  });

  app.patch('/api/super-admin/inquiries/:inquiryId', requireSuperAdmin, (req, res) => {
    const store = getStore();
    const inquiry = store.inquiries.find((i) => i.id === req.params.inquiryId);
    if (!inquiry) {
      res.status(404).json({ error: 'Inquiry not found' });
      return;
    }
    if (['New', 'Contacted', 'Onboarded'].includes(req.body?.status)) {
      inquiry.status = req.body.status;
    }
    persistStore();
    res.json({ inquiry });
  });

  // ---------------- VITE / STATIC SPA SERVING ----------------

  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(process.cwd(), 'dist');

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.use('/src/assets', express.static(path.join(distPath, 'src/assets')));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`KAVRA server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start KAVRA server:', err);
  process.exit(1);
});
