export type LanguageCode = 'en' | 'fr' | 'ar';

export interface LocalizedText {
  en: string;
  fr: string;
  ar: string;
}

export type UserRole = 'hotel_admin' | 'super_admin';

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  hotelId?: string;
  passwordHash: string;
  createdAt: string;
}

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  hotelId?: string;
  createdAt: string;
}

export type PlanName = 'Starter' | 'Professional' | 'Premium';
export type HotelStatus = 'active' | 'suspended';

export interface Hotel {
  id: string;
  slug: string;
  name: string;
  location: string;
  address: string;
  description: LocalizedText;
  welcomeMessage: LocalizedText;
  logoText: string;
  logoImage: string;
  coverImage: string;
  phone: string;
  whatsapp: string;
  email: string;
  emergencyContact: string;
  checkInTime: string;
  checkOutTime: string;
  breakfastHours: string;
  receptionHours: string;
  facilities: string[];
  status: HotelStatus;
  plan: PlanName;
  isDemo: boolean;
  pageViews: number;
  qrScans: number;
  createdAt: string;
}

export interface WifiSettings {
  hotelId: string;
  ssid: string;
  password: string;
  encryption: 'WPA' | 'WEP' | 'nopass';
  hidden: boolean;
  instructions: LocalizedText;
  updatedAt: string;
}

export type RoomStatus = 'available' | 'occupied' | 'cleaning';

export interface Room {
  id: string;
  hotelId: string;
  number: string;
  floor: string;
  type: string;
  status: RoomStatus;
  createdAt: string;
}

export interface HotelService {
  id: string;
  hotelId: string;
  key: string;
  title: LocalizedText;
  description: LocalizedText;
  icon: string;
  imageUrl: string;
  enabled: boolean;
  sortOrder: number;
}

export interface MenuCategory {
  id: string;
  hotelId: string;
  name: LocalizedText;
  sortOrder: number;
}

export interface MenuItem {
  id: string;
  hotelId: string;
  categoryId: string;
  name: LocalizedText;
  description: LocalizedText;
  price: number;
  currency: string;
  imageUrl: string;
  active: boolean;
}

export interface TransportationItem {
  id: string;
  hotelId: string;
  type: 'taxi' | 'airport_transfer' | 'car_rental' | 'shuttle';
  title: LocalizedText;
  description: LocalizedText;
  contactPhone: string;
  whatsapp: string;
  priceNote: string;
}

export interface LocalAttraction {
  id: string;
  hotelId: string;
  category: 'attraction' | 'restaurant' | 'cafe' | 'shopping' | 'activity';
  name: string;
  description: LocalizedText;
  distance: string;
  mapUrl: string;
  imageUrl: string;
}

export interface SpecialOffer {
  id: string;
  hotelId: string;
  title: LocalizedText;
  description: LocalizedText;
  priceLabel: string;
  validUntil: string;
  imageUrl: string;
  active: boolean;
}

export type RequestStatus = 'New' | 'Pending' | 'In Progress' | 'Completed' | 'Cancelled';
export type RequestCategory =
  | 'housekeeping'
  | 'maintenance'
  | 'room_service'
  | 'concierge'
  | 'restaurant_order';

export interface GuestRequest {
  id: string;
  hotelId: string;
  roomNumber: string;
  requestType: string;
  category: RequestCategory;
  message: string;
  itemsSummary?: string;
  totalAmount?: number;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
}

export interface GuestFeedback {
  id: string;
  hotelId: string;
  roomNumber: string;
  guestName: string;
  overallRating: number;
  cleanlinessRating: number;
  staffRating: number;
  restaurantRating: number;
  comment: string;
  createdAt: string;
}

export interface PricingPlan {
  id: string;
  name: PlanName;
  audience: string;
  monthlyPrice: number;
  currency: string;
  description: string;
  limits: {
    rooms: string;
    languages: string;
    qrCodes: string;
    analytics: string;
  };
  features: string[];
  highlighted: boolean;
}

export interface ContactInquiry {
  id: string;
  hotelName: string;
  contactName: string;
  email: string;
  phone: string;
  roomCount: string;
  planInterest: PlanName;
  message: string;
  status: 'New' | 'Contacted' | 'Onboarded';
  createdAt: string;
}

export interface PublicHotelBundle {
  hotel: Hotel;
  wifi: WifiSettings;
  rooms: Array<{ id: string; number: string; floor: string; type: string }>;
  services: HotelService[];
  menuCategories: MenuCategory[];
  menuItems: MenuItem[];
  transportation: TransportationItem[];
  attractions: LocalAttraction[];
  offers: SpecialOffer[];
  feedbackSummary: {
    count: number;
    averageOverall: number;
  };
}

export interface StoreState {
  users: UserRecord[];
  hotels: Hotel[];
  wifiSettings: WifiSettings[];
  rooms: Room[];
  services: HotelService[];
  menuCategories: MenuCategory[];
  menuItems: MenuItem[];
  transportation: TransportationItem[];
  attractions: LocalAttraction[];
  offers: SpecialOffer[];
  requests: GuestRequest[];
  feedback: GuestFeedback[];
  pricingPlans: PricingPlan[];
  inquiries: ContactInquiry[];
}
