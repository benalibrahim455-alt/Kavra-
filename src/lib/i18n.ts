import type { LanguageCode, LocalizedText } from '../types/kavra.ts';

export function pickLang(text: LocalizedText | string | undefined, lang: LanguageCode): string {
  if (!text) return '';
  if (typeof text === 'string') return text;
  return text[lang] || text.en || text.fr || text.ar || '';
}

export const GUEST_UI: Record<
  LanguageCode,
  {
    sampleBadge: string;
    roomLabel: string;
    selectRoom: string;
    contactReception: string;
    homeTab: string;
    servicesTab: string;
    diningTab: string;
    wifiTab: string;
    backHome: string;
    checkIn: string;
    checkOut: string;
    breakfast: string;
    reception: string;
    address: string;
    facilities: string;
    emergency: string;
    wifiTitle: string;
    networkName: string;
    wifiPassword: string;
    copyPassword: string;
    copied: string;
    scanToConnect: string;
    connectionGuide: string;
    roomServiceTitle: string;
    requestType: string;
    optionalNotes: string;
    submitRequest: string;
    submitting: string;
    requestSubmitted: string;
    recentRoomRequests: string;
    requestTypes: string[];
    restaurantTitle: string;
    allCategories: string;
    orderToRoom: string;
    yourOrderTray: string;
    itemsSelected: string;
    total: string;
    placeOrder: string;
    orderSent: string;
    transportTitle: string;
    callNow: string;
    whatsappBtn: string;
    exploreTitle: string;
    allPlaces: string;
    openInMaps: string;
    offersTitle: string;
    validUntil: string;
    requestOffer: string;
    offerRequested: string;
    feedbackTitle: string;
    guestNameOpt: string;
    overallRating: string;
    cleanlinessRating: string;
    staffRating: string;
    restaurantRating: string;
    writtenFeedback: string;
    submitFeedback: string;
    feedbackSubmitted: string;
    contactTitle: string;
    callReception: string;
    whatsappReception: string;
    emailHotel: string;
    poweredBy: string;
    guestReviewsCount: string;
  }
> = {
  en: {
    sampleBadge: 'Sample Demo Property',
    roomLabel: 'Room',
    selectRoom: 'Select your room',
    contactReception: 'Contact Reception',
    homeTab: 'Concierge',
    servicesTab: 'Services',
    diningTab: 'Dining',
    wifiTab: 'Wi-Fi',
    backHome: 'All Services',
    checkIn: 'Check-In',
    checkOut: 'Check-Out',
    breakfast: 'Breakfast',
    reception: 'Reception',
    address: 'Address',
    facilities: 'Hotel Facilities',
    emergency: 'Emergency Line',
    wifiTitle: 'Instant Guest Wi-Fi',
    networkName: 'Network Name (SSID)',
    wifiPassword: 'Password',
    copyPassword: 'Copy Password',
    copied: 'Password Copied',
    scanToConnect: 'Scan QR with Camera to Auto-Connect',
    connectionGuide: 'Connection Instructions',
    roomServiceTitle: 'In-Room Requests',
    requestType: 'Request Type',
    optionalNotes: 'Optional message or preferences',
    submitRequest: 'Send Request to Reception',
    submitting: 'Sending...',
    requestSubmitted: 'Your request has been sent directly to our team.',
    recentRoomRequests: 'Submitted in this session',
    requestTypes: [
      'Extra towels',
      'Room cleaning',
      'Maintenance',
      'Room service',
      'Extra pillows',
      'Other requests',
    ],
    restaurantTitle: 'Restaurant & In-Room Dining',
    allCategories: 'All',
    orderToRoom: 'Add to Order',
    yourOrderTray: 'In-Room Dining Tray',
    itemsSelected: 'items',
    total: 'Total',
    placeOrder: 'Send Order to Kitchen',
    orderSent: 'Your dining order has been sent to your room service team.',
    transportTitle: 'Transfers & Transportation',
    callNow: 'Call',
    whatsappBtn: 'WhatsApp',
    exploreTitle: 'Explore Local Area',
    allPlaces: 'All',
    openInMaps: 'Open in Maps',
    offersTitle: 'Curated Experiences & Offers',
    validUntil: 'Valid until',
    requestOffer: 'Request This Offer',
    offerRequested: 'Concierge notified — we will confirm availability shortly.',
    feedbackTitle: 'Share Your Stay Experience',
    guestNameOpt: 'Your name (optional)',
    overallRating: 'Overall Experience',
    cleanlinessRating: 'Cleanliness',
    staffRating: 'Hospitality & Staff',
    restaurantRating: 'Restaurant & Dining',
    writtenFeedback: 'Tell us about your stay',
    submitFeedback: 'Submit Feedback',
    feedbackSubmitted: 'Thank you. Your feedback helps us refine every detail.',
    contactTitle: 'Reception & Concierge',
    callReception: 'Call Reception',
    whatsappReception: 'WhatsApp Concierge',
    emailHotel: 'Email Hotel',
    poweredBy: 'Digital Guest Experience powered by KAVRA',
    guestReviewsCount: 'guest reviews',
  },
  fr: {
    sampleBadge: 'Établissement Démo',
    roomLabel: 'Chambre',
    selectRoom: 'Votre numéro de chambre',
    contactReception: 'Contacter la Réception',
    homeTab: 'Conciergerie',
    servicesTab: 'Services',
    diningTab: 'Restaurant',
    wifiTab: 'Wi-Fi',
    backHome: 'Tous les Services',
    checkIn: 'Arrivée',
    checkOut: 'Départ',
    breakfast: 'Petit-Déjeuner',
    reception: 'Réception',
    address: 'Adresse',
    facilities: 'Équipements de l’Hôtel',
    emergency: 'Ligne d’Urgence',
    wifiTitle: 'Connexion Wi-Fi Invité',
    networkName: 'Nom du réseau (SSID)',
    wifiPassword: 'Mot de passe',
    copyPassword: 'Copier le mot de passe',
    copied: 'Mot de passe copié',
    scanToConnect: 'Scannez ce QR pour vous connecter automatiquement',
    connectionGuide: 'Instructions de connexion',
    roomServiceTitle: 'Services en Chambre',
    requestType: 'Type de demande',
    optionalNotes: 'Message ou précisions (optionnel)',
    submitRequest: 'Envoyer à la Réception',
    submitting: 'Envoi...',
    requestSubmitted: 'Votre demande a été transmise à notre équipe.',
    recentRoomRequests: 'Demandes envoyées durant cette session',
    requestTypes: [
      'Serviettes supplémentaires',
      'Ménage de la chambre',
      'Maintenance',
      'Room service',
      'Oreillers supplémentaires',
      'Autre demande',
    ],
    restaurantTitle: 'Restaurant & Service en Chambre',
    allCategories: 'Tout',
    orderToRoom: 'Ajouter',
    yourOrderTray: 'Votre Commande en Chambre',
    itemsSelected: 'articles',
    total: 'Total',
    placeOrder: 'Envoyer la Commande',
    orderSent: 'Votre commande culinaire a bien été transmise.',
    transportTitle: 'Transferts & Transports',
    callNow: 'Appeler',
    whatsappBtn: 'WhatsApp',
    exploreTitle: 'Découvrir les Environs',
    allPlaces: 'Tout',
    openInMaps: 'Voir sur la carte',
    offersTitle: 'Offres & Expériences Exclusives',
    validUntil: 'Valable jusqu’au',
    requestOffer: 'Réserver cette Offre',
    offerRequested: 'Conciergerie informée — confirmation rapide en cours.',
    feedbackTitle: 'Votre Avis sur le Séjour',
    guestNameOpt: 'Votre nom (optionnel)',
    overallRating: 'Note Globale',
    cleanlinessRating: 'Propreté',
    staffRating: 'Accueil & Personnel',
    restaurantRating: 'Restaurant',
    writtenFeedback: 'Partagez votre expérience',
    submitFeedback: 'Envoyer votre Avis',
    feedbackSubmitted: 'Merci pour votre précieux retour.',
    contactTitle: 'Réception & Conciergerie',
    callReception: 'Appeler la Réception',
    whatsappReception: 'WhatsApp Conciergerie',
    emailHotel: 'Envoyer un E-mail',
    poweredBy: 'Expérience digitale propulsée par KAVRA',
    guestReviewsCount: 'avis clients',
  },
  ar: {
    sampleBadge: 'نموذج فندق تجريبي',
    roomLabel: 'غرفة',
    selectRoom: 'اختر رقم غرفتك',
    contactReception: 'تواصل مع الاستقبال',
    homeTab: 'الكونسيرج',
    servicesTab: 'الخدمات',
    diningTab: 'المطعم',
    wifiTab: 'الواي فاي',
    backHome: 'جميع الخدمات',
    checkIn: 'تسجيل الدخول',
    checkOut: 'تسجيل المغادرة',
    breakfast: 'الإفطار',
    reception: 'الاستقبال',
    address: 'العنوان',
    facilities: 'مرافق الفندق',
    emergency: 'خط الطوارئ',
    wifiTitle: 'شبكة الواي فاي للضيوف',
    networkName: 'اسم الشبكة (SSID)',
    wifiPassword: 'كلمة المرور',
    copyPassword: 'نسخ كلمة المرور',
    copied: 'تم نسخ كلمة المرور',
    scanToConnect: 'امسح رمز QR بالكاميرا للاتصال التلقائي',
    connectionGuide: 'تعليمات الاتصال',
    roomServiceTitle: 'طلبات الخدمة في الغرفة',
    requestType: 'نوع الطلب',
    optionalNotes: 'ملاحظات أو تفاصيل إضافية (اختياري)',
    submitRequest: 'إرسال الطلب للاستقبال',
    submitting: 'جاري الإرسال...',
    requestSubmitted: 'تم إرسال طلبك مباشرة إلى فريق الفندق.',
    recentRoomRequests: 'الطلبات المرسلة في هذه الجلسة',
    requestTypes: [
      'مناشف إضافية',
      'تنظيف الغرفة',
      'صيانة',
      'خدمة الغرف',
      'وسائد إضافية',
      'طلبات أخرى',
    ],
    restaurantTitle: 'المطعم وخدمة الغرف',
    allCategories: 'الكل',
    orderToRoom: 'أضف للطلب',
    yourOrderTray: 'سلة طلب الطعام للغرفة',
    itemsSelected: 'أصناف',
    total: 'المجموع',
    placeOrder: 'إرسال الطلب للمطبخ',
    orderSent: 'تم إرسال طلب الطعام إلى فريق خدمة الغرف.',
    transportTitle: 'المواصلات والنقل الخاص',
    callNow: 'اتصال',
    whatsappBtn: 'واتساب',
    exploreTitle: 'استكشف المنطقة المحلية',
    allPlaces: 'الكل',
    openInMaps: 'عرض على الخريطة',
    offersTitle: 'العروض والتجارب الخاصة',
    validUntil: 'ساري حتى',
    requestOffer: 'طلب هذا العرض',
    offerRequested: 'تم إشعار الكونسيرج وسنتواصل معك لتأكيد الحجز.',
    feedbackTitle: 'شاركنا تقييم إقامتك',
    guestNameOpt: 'الاسم (اختياري)',
    overallRating: 'التقييم العام',
    cleanlinessRating: 'النظافة',
    staffRating: 'الطاقم والضيافة',
    restaurantRating: 'المطعم',
    writtenFeedback: 'أخبرنا عن تجربتك خلال الإقامة',
    submitFeedback: 'إرسال التقييم',
    feedbackSubmitted: 'شكراً لك. ملاحظاتك تساعدنا على تقديم الأفضل دائماً.',
    contactTitle: 'الاستقبال والكونسيرج',
    callReception: 'الاتصال بالاستقبال',
    whatsappReception: 'واتساب الاستقبال',
    emailHotel: 'مراسلة عبر البريد',
    poweredBy: 'تجربة ضيافة رقمية مدعومة من KAVRA',
    guestReviewsCount: 'تقييم ضيوف',
  },
};
