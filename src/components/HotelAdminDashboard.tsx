import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  BedDouble,
  Bell,
  Building2,
  Compass,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Pencil,
  Plus,
  QrCode,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UtensilsCrossed,
  Wifi,
  X,
} from 'lucide-react';
import { KavraLogo } from './KavraLogo.tsx';
import { QrCodeView } from './QrCodeView.tsx';
import { readAndCompressImage } from '../lib/imageUpload.ts';
import { buildWifiQrPayload, getHotelGuestUrl } from '../lib/qr.ts';
import type {
  GuestFeedback,
  GuestRequest,
  Hotel,
  HotelService,
  LocalAttraction,
  MenuCategory,
  MenuItem,
  RequestStatus,
  Room,
  RoomStatus,
  SafeUser,
  SpecialOffer,
  TransportationItem,
  WifiSettings,
} from '../types/kavra.ts';

interface HotelAdminDashboardProps {
  token: string;
  user: SafeUser;
  onLogout: () => void;
  onPreviewGuest: (slug: string) => void;
}

interface WorkspacePayload {
  hotel: Hotel;
  wifi: WifiSettings;
  rooms: Room[];
  services: HotelService[];
  menuCategories: MenuCategory[];
  menuItems: MenuItem[];
  transportation: TransportationItem[];
  attractions: LocalAttraction[];
  offers: SpecialOffer[];
  requests: GuestRequest[];
  feedback: GuestFeedback[];
}

type AdminTab =
  | 'overview'
  | 'requests'
  | 'wifi'
  | 'qr'
  | 'info'
  | 'rooms'
  | 'services'
  | 'restaurant'
  | 'offers'
  | 'local'
  | 'feedback';

const COVER_PRESETS = [
  {
    label: 'Marrakech Suite Terrace',
    url: '/src/assets/images/royal_palace_cover_1797177953405.jpg',
  },
  {
    label: 'Twilight Riad Courtyard',
    url: '/src/assets/images/hero_luxury_riad_1797177953634.jpg',
  },
  {
    label: 'Spa Hammam Sanctuary',
    url: '/src/assets/images/spa_hammam_sanctuary_1797177953269.jpg',
  },
];

const FOOD_PRESETS = [
  { label: 'Tagine & Mains', url: '/src/assets/images/cuisine_tagine_gourmet_1797177953252.jpg' },
  { label: 'Mint Tea & Pastry', url: '/src/assets/images/cuisine_mint_tea_pastry_1797177953267.jpg' },
  { label: 'Spa & Wellness', url: '/src/assets/images/spa_hammam_sanctuary_1797177953269.jpg' },
];

export function HotelAdminDashboard({
  token,
  user,
  onLogout,
  onPreviewGuest,
}: HotelAdminDashboardProps) {
  const hotelId = user.hotelId || 'hotel_royal_palace';
  const [workspace, setWorkspace] = useState<WorkspacePayload | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [sseConnected, setSseConnected] = useState(false);

  // Requests filters
  const [reqSearch, setReqSearch] = useState('');
  const [reqStatusFilter, setReqStatusFilter] = useState<string>('All');

  // Wi-Fi form
  const [wifiSsid, setWifiSsid] = useState('');
  const [wifiPass, setWifiPass] = useState('');
  const [wifiEnc, setWifiEnc] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [wifiHidden, setWifiHidden] = useState(false);
  const [wifiInstrEn, setWifiInstrEn] = useState('');
  const [wifiInstrFr, setWifiInstrFr] = useState('');
  const [wifiInstrAr, setWifiInstrAr] = useState('');

  // Hotel info form
  const [infoForm, setInfoForm] = useState<Hotel | null>(null);
  const [newFacility, setNewFacility] = useState('');

  // Rooms form & inline edit
  const [newRoomNum, setNewRoomNum] = useState('');
  const [newRoomFloor, setNewRoomFloor] = useState('1st Floor');
  const [newRoomType, setNewRoomType] = useState('Deluxe Suite');
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [selectedQrRoom, setSelectedQrRoom] = useState<string>('');
  const [confirmDeleteRoomId, setConfirmDeleteRoomId] = useState<string | null>(null);

  // Services form & inline edit
  const [newSvcTitle, setNewSvcTitle] = useState('');
  const [newSvcDesc, setNewSvcDesc] = useState('');
  const [editingService, setEditingService] = useState<HotelService | null>(null);

  // Restaurant form & inline edit
  const [newCatName, setNewCatName] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemDesc, setNewItemDesc] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('150');
  const [newItemCat, setNewItemCat] = useState('');
  const [newItemImage, setNewItemImage] = useState(FOOD_PRESETS[0].url);
  const [editingMenuItem, setEditingMenuItem] = useState<MenuItem | null>(null);
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null);

  // Offers form & inline edit
  const [newOfferTitle, setNewOfferTitle] = useState('');
  const [newOfferDesc, setNewOfferDesc] = useState('');
  const [newOfferPrice, setNewOfferPrice] = useState('650 MAD');
  const [newOfferValid, setNewOfferValid] = useState('2027-06-30');
  const [newOfferImage, setNewOfferImage] = useState(
    '/src/assets/images/spa_hammam_sanctuary_1797177953269.jpg',
  );
  const [editingOffer, setEditingOffer] = useState<SpecialOffer | null>(null);
  const [confirmDeleteOfferId, setConfirmDeleteOfferId] = useState<string | null>(null);

  // Transportation & Local Area
  const [newTrType, setNewTrType] = useState<TransportationItem['type']>('taxi');
  const [newTrTitle, setNewTrTitle] = useState('');
  const [newTrPhone, setNewTrPhone] = useState('');
  const [newTrWhatsapp, setNewTrWhatsapp] = useState('');
  const [newTrPrice, setNewTrPrice] = useState('');
  const [newTrDesc, setNewTrDesc] = useState('');

  const [newPlaceCat, setNewPlaceCat] = useState<LocalAttraction['category']>('attraction');
  const [newPlaceName, setNewPlaceName] = useState('');
  const [newPlaceDist, setNewPlaceDist] = useState('10 min drive');
  const [newPlaceMap, setNewPlaceMap] = useState('');
  const [newPlaceDesc, setNewPlaceDesc] = useState('');

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    }),
    [token],
  );

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/workspace`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not load workspace');
      setWorkspace(json);

      if (json.wifi) {
        setWifiSsid(json.wifi.ssid);
        setWifiPass(json.wifi.password);
        setWifiEnc(json.wifi.encryption);
        setWifiHidden(Boolean(json.wifi.hidden));
        setWifiInstrEn(json.wifi.instructions?.en || '');
        setWifiInstrFr(json.wifi.instructions?.fr || '');
        setWifiInstrAr(json.wifi.instructions?.ar || '');
      }
      if (json.hotel) {
        setInfoForm(json.hotel);
      }
      if (json.rooms?.length) {
        setSelectedQrRoom((prev) => prev || json.rooms[0].number);
      }
      if (json.menuCategories?.length) {
        setNewItemCat((prev) => prev || json.menuCategories[0].id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load workspace');
    } finally {
      setLoading(false);
    }
  }, [hotelId, token]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    const sse = new EventSource(
      `/api/admin/hotels/${hotelId}/events?token=${encodeURIComponent(token)}`,
    );
    sse.addEventListener('connected', () => setSseConnected(true));
    sse.addEventListener('request_created', (ev) => {
      try {
        const created = JSON.parse((ev as MessageEvent).data) as GuestRequest;
        setWorkspace((prev) =>
          prev ? { ...prev, requests: [created, ...prev.requests] } : prev,
        );
      } catch {
        // ignore
      }
    });
    sse.addEventListener('request_updated', (ev) => {
      try {
        const updated = JSON.parse((ev as MessageEvent).data) as GuestRequest;
        setWorkspace((prev) =>
          prev
            ? {
                ...prev,
                requests: prev.requests.map((r) => (r.id === updated.id ? updated : r)),
              }
            : prev,
        );
      } catch {
        // ignore
      }
    });
    sse.addEventListener('feedback_created', (ev) => {
      try {
        const created = JSON.parse((ev as MessageEvent).data) as GuestFeedback;
        setWorkspace((prev) =>
          prev ? { ...prev, feedback: [created, ...prev.feedback] } : prev,
        );
      } catch {
        // ignore
      }
    });
    sse.onerror = () => setSseConnected(false);
    return () => {
      sse.close();
      setSseConnected(false);
    };
  }, [hotelId, token]);

  const requestStats = useMemo(() => {
    const reqs = workspace?.requests || [];
    return {
      total: reqs.length,
      newCount: reqs.filter((r) => r.status === 'New').length,
      pendingCount: reqs.filter((r) => r.status === 'Pending' || r.status === 'In Progress').length,
      completedCount: reqs.filter((r) => r.status === 'Completed').length,
    };
  }, [workspace?.requests]);

  const filteredRequests = useMemo(() => {
    const reqs = workspace?.requests || [];
    return reqs.filter((r) => {
      const matchesStatus = reqStatusFilter === 'All' || r.status === reqStatusFilter;
      const q = reqSearch.trim().toLowerCase();
      const matchesSearch =
        !q ||
        r.roomNumber.toLowerCase().includes(q) ||
        r.requestType.toLowerCase().includes(q) ||
        r.message.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [workspace?.requests, reqStatusFilter, reqSearch]);

  const liveWifiQrPayload = useMemo(
    () =>
      buildWifiQrPayload({
        ssid: wifiSsid || 'Hotel_Guest',
        password: wifiPass,
        encryption: wifiEnc,
        hidden: wifiHidden,
      }),
    [wifiSsid, wifiPass, wifiEnc, wifiHidden],
  );

  const handleFileUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    onResult: (dataUrl: string) => void,
    maxDim = 1000,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await readAndCompressImage(file, maxDim);
      onResult(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Image upload failed');
    }
    e.target.value = '';
  };

  // Request status
  const handleUpdateRequestStatus = async (requestId: string, status: RequestStatus) => {
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/requests/${requestId}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not update status');
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              requests: prev.requests.map((r) => (r.id === requestId ? json.request : r)),
            }
          : prev,
      );
      flashNotice(`Request updated to ${status}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed');
    }
  };

  // Wi-Fi
  const handleSaveWifi = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/wifi`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({
          ssid: wifiSsid,
          password: wifiPass,
          encryption: wifiEnc,
          hidden: wifiHidden,
          instructions: { en: wifiInstrEn, fr: wifiInstrFr, ar: wifiInstrAr },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not save Wi-Fi settings');
      setWorkspace((prev) => (prev ? { ...prev, wifi: json.wifi } : prev));
      flashNotice('Wi-Fi credentials saved and Wi-Fi QR code regenerated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Save failed');
    }
  };

  // Hotel info
  const handleSaveInfo = async (e: FormEvent) => {
    e.preventDefault();
    if (!infoForm) return;
    setErrorMsg('');
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/info`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify(infoForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not save hotel info');
      setWorkspace((prev) => (prev ? { ...prev, hotel: json.hotel } : prev));
      setInfoForm(json.hotel);
      flashNotice('Hotel information updated. Your permanent QR link remains unchanged.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Save failed');
    }
  };

  // Rooms
  const handleAddRoom = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/rooms`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          number: newRoomNum,
          floor: newRoomFloor,
          type: newRoomType,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not add room');
      setWorkspace((prev) => (prev ? { ...prev, rooms: [...prev.rooms, json.room] } : prev));
      setNewRoomNum('');
      flashNotice(`Room ${json.room.number} added.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Add room failed');
    }
  };

  const handleSaveEditRoom = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingRoom) return;
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/rooms/${editingRoom.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          number: editingRoom.number,
          floor: editingRoom.floor,
          type: editingRoom.type,
          status: editingRoom.status,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Update failed');
      setWorkspace((prev) =>
        prev
          ? { ...prev, rooms: prev.rooms.map((r) => (r.id === editingRoom.id ? json.room : r)) }
          : prev,
      );
      setEditingRoom(null);
      flashNotice(`Room ${json.room.number} updated.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleRoomStatusChange = async (roomId: string, status: RoomStatus) => {
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/rooms/${roomId}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (res.ok) {
        setWorkspace((prev) =>
          prev
            ? { ...prev, rooms: prev.rooms.map((r) => (r.id === roomId ? json.room : r)) }
            : prev,
        );
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/rooms/${roomId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (res.ok) {
        setWorkspace((prev) =>
          prev ? { ...prev, rooms: prev.rooms.filter((r) => r.id !== roomId) } : prev,
        );
        setConfirmDeleteRoomId(null);
        flashNotice('Room removed.');
      }
    } catch {
      // ignore
    }
  };

  // Services
  const handleToggleService = async (svc: HotelService) => {
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/services/${svc.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ enabled: !svc.enabled }),
      });
      const json = await res.json();
      if (res.ok) {
        setWorkspace((prev) =>
          prev
            ? {
                ...prev,
                services: prev.services.map((s) => (s.id === svc.id ? json.service : s)),
              }
            : prev,
        );
      }
    } catch {
      // ignore
    }
  };

  const handleSaveEditService = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingService) return;
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/services/${editingService.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          title: editingService.title,
          description: editingService.description,
          imageUrl: editingService.imageUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not update service');
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              services: prev.services.map((s) =>
                s.id === editingService.id ? json.service : s,
              ),
            }
          : prev,
      );
      setEditingService(null);
      flashNotice('Service updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleAddService = async (e: FormEvent) => {
    e.preventDefault();
    if (!newSvcTitle.trim()) return;
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/services`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ title: newSvcTitle, description: newSvcDesc }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not add service');
      setWorkspace((prev) =>
        prev ? { ...prev, services: [...prev.services, json.service] } : prev,
      );
      setNewSvcTitle('');
      setNewSvcDesc('');
      flashNotice('Service added.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed');
    }
  };

  // Menu Categories & Items
  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/menu-categories`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ name: newCatName }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not add category');
      setWorkspace((prev) =>
        prev ? { ...prev, menuCategories: [...prev.menuCategories, json.category] } : prev,
      );
      setNewCatName('');
      setNewItemCat((prev) => prev || json.category.id);
      flashNotice('Menu category added.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/menu-categories/${catId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (res.ok) {
        setWorkspace((prev) =>
          prev
            ? {
                ...prev,
                menuCategories: prev.menuCategories.filter((c) => c.id !== catId),
              }
            : prev,
        );
        flashNotice('Category removed.');
      }
    } catch {
      // ignore
    }
  };

  const handleAddMenuItem = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/menu-items`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name: newItemName,
          description: newItemDesc,
          price: Number(newItemPrice),
          categoryId: newItemCat,
          imageUrl: newItemImage,
          currency: 'MAD',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not add menu item');
      setWorkspace((prev) =>
        prev ? { ...prev, menuItems: [...prev.menuItems, json.item] } : prev,
      );
      setNewItemName('');
      setNewItemDesc('');
      flashNotice('Dish added to digital menu.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleSaveEditMenuItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingMenuItem) return;
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/menu-items/${editingMenuItem.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          name: editingMenuItem.name,
          description: editingMenuItem.description,
          price: editingMenuItem.price,
          categoryId: editingMenuItem.categoryId,
          imageUrl: editingMenuItem.imageUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not update item');
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              menuItems: prev.menuItems.map((m) =>
                m.id === editingMenuItem.id ? json.item : m,
              ),
            }
          : prev,
      );
      setEditingMenuItem(null);
      flashNotice('Menu item updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleToggleMenuItem = async (item: MenuItem) => {
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/menu-items/${item.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ active: !item.active }),
      });
      const json = await res.json();
      if (res.ok) {
        setWorkspace((prev) =>
          prev
            ? {
                ...prev,
                menuItems: prev.menuItems.map((m) => (m.id === item.id ? json.item : m)),
              }
            : prev,
        );
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteMenuItem = async (itemId: string) => {
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/menu-items/${itemId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (res.ok) {
        setWorkspace((prev) =>
          prev ? { ...prev, menuItems: prev.menuItems.filter((m) => m.id !== itemId) } : prev,
        );
        setConfirmDeleteItemId(null);
      }
    } catch {
      // ignore
    }
  };

  // Offers
  const handleAddOffer = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/offers`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          title: newOfferTitle,
          description: newOfferDesc,
          priceLabel: newOfferPrice,
          validUntil: newOfferValid,
          imageUrl: newOfferImage,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not create offer');
      setWorkspace((prev) => (prev ? { ...prev, offers: [...prev.offers, json.offer] } : prev));
      setNewOfferTitle('');
      setNewOfferDesc('');
      flashNotice('Special offer published.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleSaveEditOffer = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingOffer) return;
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/offers/${editingOffer.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          title: editingOffer.title,
          description: editingOffer.description,
          priceLabel: editingOffer.priceLabel,
          validUntil: editingOffer.validUntil,
          imageUrl: editingOffer.imageUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not update offer');
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              offers: prev.offers.map((o) => (o.id === editingOffer.id ? json.offer : o)),
            }
          : prev,
      );
      setEditingOffer(null);
      flashNotice('Special offer updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleToggleOffer = async (offer: SpecialOffer) => {
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/offers/${offer.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ active: !offer.active }),
      });
      const json = await res.json();
      if (res.ok) {
        setWorkspace((prev) =>
          prev
            ? { ...prev, offers: prev.offers.map((o) => (o.id === offer.id ? json.offer : o)) }
            : prev,
        );
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteOffer = async (offerId: string) => {
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/offers/${offerId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (res.ok) {
        setWorkspace((prev) =>
          prev ? { ...prev, offers: prev.offers.filter((o) => o.id !== offerId) } : prev,
        );
        setConfirmDeleteOfferId(null);
      }
    } catch {
      // ignore
    }
  };

  // Transportation & Attractions
  const handleAddTransport = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTrTitle.trim()) return;
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/transportation`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          type: newTrType,
          title: newTrTitle,
          description: newTrDesc,
          contactPhone: newTrPhone,
          whatsapp: newTrWhatsapp,
          priceNote: newTrPrice,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not add transport');
      setWorkspace((prev) =>
        prev ? { ...prev, transportation: [...prev.transportation, json.item] } : prev,
      );
      setNewTrTitle('');
      setNewTrDesc('');
      setNewTrPhone('');
      setNewTrWhatsapp('');
      setNewTrPrice('');
      flashNotice('Transportation contact added.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleDeleteTransport = async (trId: string) => {
    const res = await fetch(`/api/admin/hotels/${hotelId}/transportation/${trId}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      setWorkspace((prev) =>
        prev ? { ...prev, transportation: prev.transportation.filter((t) => t.id !== trId) } : prev,
      );
    }
  };

  const handleAddAttraction = async (e: FormEvent) => {
    e.preventDefault();
    if (!newPlaceName.trim()) return;
    try {
      const res = await fetch(`/api/admin/hotels/${hotelId}/attractions`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          category: newPlaceCat,
          name: newPlaceName,
          distance: newPlaceDist,
          mapUrl: newPlaceMap,
          description: newPlaceDesc,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not add place');
      setWorkspace((prev) =>
        prev ? { ...prev, attractions: [...prev.attractions, json.attraction] } : prev,
      );
      setNewPlaceName('');
      setNewPlaceMap('');
      setNewPlaceDesc('');
      flashNotice('Local recommendation added.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleDeleteAttraction = async (attrId: string) => {
    const res = await fetch(`/api/admin/hotels/${hotelId}/attractions/${attrId}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      setWorkspace((prev) =>
        prev ? { ...prev, attractions: prev.attractions.filter((a) => a.id !== attrId) } : prev,
      );
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard; count?: number }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'requests', label: 'Guest Requests', icon: Bell, count: requestStats.newCount },
    { id: 'wifi', label: 'Wi-Fi Management', icon: Wifi },
    { id: 'qr', label: 'QR Code Studio', icon: QrCode },
    { id: 'info', label: 'Hotel Information', icon: Building2 },
    { id: 'rooms', label: 'Rooms', icon: BedDouble },
    { id: 'services', label: 'Services', icon: Sparkles },
    { id: 'restaurant', label: 'Restaurant Menu', icon: UtensilsCrossed },
    { id: 'offers', label: 'Special Offers', icon: Sparkles },
    { id: 'local', label: 'Transport & Local Area', icon: Compass },
    { id: 'feedback', label: 'Guest Feedback', icon: Star },
  ];

  if (loading && !workspace) {
    return (
      <div className="min-h-screen bg-[#F7F6FA] flex items-center justify-center p-6">
        <div className="text-sm text-[#202027]/70">Loading hotel operations dashboard...</div>
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="min-h-screen bg-[#F7F6FA] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-[#E7E4F0] p-8 text-center space-y-3">
          <div className="text-sm text-red-600">{errorMsg || 'Workspace unavailable'}</div>
          <button
            type="button"
            onClick={onLogout}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#101014] text-white cursor-pointer"
          >
            Back to Sign In
          </button>
        </div>
      </div>
    );
  }

  const { hotel } = workspace;
  const mainHotelUrl = getHotelGuestUrl(hotel.slug);
  const selectedRoomUrl = selectedQrRoom
    ? getHotelGuestUrl(hotel.slug, selectedQrRoom)
    : mainHotelUrl;

  const avgRating =
    workspace.feedback.length > 0
      ? (
          workspace.feedback.reduce((acc, f) => acc + f.overallRating, 0) /
          workspace.feedback.length
        ).toFixed(1)
      : '—';

  return (
    <div className="min-h-screen bg-[#F7F6FA] text-[#202027] flex">
      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-64 bg-[#101014] text-white flex flex-col justify-between transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-16 px-5 border-b border-white/10 flex items-center justify-between">
            <KavraLogo inverted size="sm" />
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-white/70 hover:text-white"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-5 py-4 border-b border-white/10">
            <div className="text-xs text-[#B99AFF] font-medium truncate">{hotel.plan} Plan</div>
            <div className="text-sm font-semibold text-white truncate mt-0.5">{hotel.name}</div>
            <div className="text-xs text-white/55 truncate">{hotel.location}</div>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#7138D8] text-white'
                      : 'text-white/70 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-white/15 text-white tabular-nums">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-2">
          <div className="text-[11px] text-white/55 truncate">{user.email}</div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-medium bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-30 h-16 bg-white border-b border-[#ECE9F4] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#E7E4F0]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium text-[#202027]/60 truncate">
              {hotel.name} <span className="mx-1.5">/</span>
              <span className="text-[#101014] font-semibold">
                {navItems.find((n) => n.id === activeTab)?.label}
              </span>
            </div>
            {sseConnected && (
              <span
                title="Live updates connected"
                className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                Live
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onPreviewGuest(hotel.slug)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#101014] text-white hover:bg-[#7138D8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Preview Guest Page
          </button>
        </header>

        <main className="p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {notice && (
            <div className="no-print p-3.5 rounded-xl bg-[#7138D8]/10 border border-[#7138D8]/30 text-sm text-[#101014]">
              {notice}
            </div>
          )}
          {errorMsg && (
            <div className="no-print p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              {errorMsg}
            </div>
          )}

          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-white border border-[#E7E4F0] p-5">
                  <div className="text-xs text-[#202027]/60">Total Guest Requests</div>
                  <div className="mt-1 text-2xl font-semibold text-[#101014] tabular-nums">
                    {requestStats.total}
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E7E4F0] p-5">
                  <div className="text-xs text-[#202027]/60">New Requests</div>
                  <div className="mt-1 text-2xl font-semibold text-[#7138D8] tabular-nums">
                    {requestStats.newCount}
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E7E4F0] p-5">
                  <div className="text-xs text-[#202027]/60">Pending / In Progress</div>
                  <div className="mt-1 text-2xl font-semibold text-amber-700 tabular-nums">
                    {requestStats.pendingCount}
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E7E4F0] p-5">
                  <div className="text-xs text-[#202027]/60">Completed Requests</div>
                  <div className="mt-1 text-2xl font-semibold text-emerald-700 tabular-nums">
                    {requestStats.completedCount}
                  </div>
                </div>
              </div>

              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 rounded-2xl bg-white border border-[#E7E4F0] p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-[#101014]">Recent Guest Activity</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('requests')}
                      className="text-xs font-semibold text-[#7138D8] hover:underline cursor-pointer"
                    >
                      Manage all
                    </button>
                  </div>
                  {workspace.requests.length === 0 ? (
                    <p className="text-sm text-[#202027]/60">
                      No guest requests yet. Requests sent from your guest QR page appear here live.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#ECE9F4]">
                      {workspace.requests.slice(0, 6).map((req) => (
                        <div key={req.id} className="py-3 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#101014] truncate">
                              <span className="font-mono text-[#7138D8] mr-2">
                                Room {req.roomNumber}
                              </span>
                              {req.requestType}
                            </div>
                            <div className="text-xs text-[#202027]/65 truncate">
                              {req.itemsSummary || req.message || 'No additional message'}
                            </div>
                          </div>
                          <span className="text-xs font-semibold text-[#202027]/75 whitespace-nowrap">
                            {req.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-4 rounded-2xl bg-white border border-[#E7E4F0] p-6 space-y-4">
                  <h2 className="text-base font-semibold text-[#101014]">Guest Page Analytics</h2>
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[#202027]/70">Guide Page Views</span>
                      <span className="font-mono font-semibold tabular-nums">{hotel.pageViews}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[#202027]/70">QR Code Scans</span>
                      <span className="font-mono font-semibold tabular-nums">{hotel.qrScans}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[#202027]/70">Active Rooms</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {workspace.rooms.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[#202027]/70">Guest Satisfaction</span>
                      <span className="font-mono font-semibold text-[#7138D8] tabular-nums">
                        {avgRating} / 5.0
                      </span>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-[#ECE9F4]">
                    <div className="text-xs text-[#202027]/60 mb-1">Permanent Guest URL</div>
                    <div className="font-mono text-xs text-[#101014] break-all">{mainHotelUrl}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* GUEST REQUESTS */}
          {activeTab === 'requests' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="w-4 h-4 text-[#202027]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={reqSearch}
                    onChange={(e) => setReqSearch(e.target.value)}
                    placeholder="Search room or request..."
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-white border border-[#E7E4F0] text-sm focus:outline-none focus:border-[#7138D8]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border border-[#E7E4F0]">
                  {(['All', 'New', 'Pending', 'In Progress', 'Completed', 'Cancelled'] as const).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setReqStatusFilter(st)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          reqStatusFilter === st
                            ? 'bg-[#101014] text-white'
                            : 'text-[#202027]/70 hover:text-[#101014]'
                        }`}
                      >
                        {st}
                      </button>
                    ),
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#E7E4F0] overflow-x-auto">
                {filteredRequests.length === 0 ? (
                  <div className="p-10 text-center text-sm text-[#202027]/60">
                    No matching guest requests found.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#ECE9F4] text-xs text-[#202027]/60">
                        <th className="py-3.5 px-5 font-medium">Room</th>
                        <th className="py-3.5 px-4 font-medium">Request Type</th>
                        <th className="py-3.5 px-4 font-medium">Guest Message / Items</th>
                        <th className="py-3.5 px-4 font-medium">Time</th>
                        <th className="py-3.5 px-5 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECE9F4]">
                      {filteredRequests.map((req) => (
                        <tr key={req.id} className="hover:bg-[#F7F6FA]/60">
                          <td className="py-3.5 px-5 font-mono font-semibold text-[#101014] tabular-nums">
                            {req.roomNumber}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-[#101014]">
                            {req.requestType}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#202027]/75 max-w-md">
                            {req.itemsSummary && (
                              <div className="font-medium text-[#7138D8] mb-0.5">
                                {req.itemsSummary}{' '}
                                {typeof req.totalAmount === 'number'
                                  ? `(${req.totalAmount} MAD)`
                                  : ''}
                              </div>
                            )}
                            <div>{req.message || '—'}</div>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-[#202027]/60 tabular-nums whitespace-nowrap">
                            {new Date(req.createdAt).toLocaleString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-3.5 px-5">
                            <select
                              value={req.status}
                              onChange={(e) =>
                                handleUpdateRequestStatus(req.id, e.target.value as RequestStatus)
                              }
                              className="px-3 py-1.5 rounded-lg border border-[#E2DFEC] text-xs font-semibold bg-white focus:outline-none focus:border-[#7138D8]"
                            >
                              <option value="New">New</option>
                              <option value="Pending">Pending</option>
                              <option value="In Progress">In Progress</option>
                              <option value="Completed">Completed</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* WI-FI MANAGEMENT */}
          {activeTab === 'wifi' && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleSaveWifi}
                className="no-print lg:col-span-7 rounded-2xl bg-white border border-[#E7E4F0] p-6 space-y-4"
              >
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold text-[#101014]">Hotel Wi-Fi Credentials</h2>
                  <p className="text-xs text-[#202027]/65">
                    Updating your SSID or password automatically regenerates the Wi-Fi auto-connect
                    QR code while keeping your main KAVRA hotel QR code unchanged.
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                      Wi-Fi Network Name (SSID) *
                    </label>
                    <input
                      type="text"
                      required
                      value={wifiSsid}
                      onChange={(e) => setWifiSsid(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] font-mono text-sm focus:outline-none focus:border-[#7138D8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                      Wi-Fi Password
                    </label>
                    <input
                      type="text"
                      value={wifiPass}
                      onChange={(e) => setWifiPass(e.target.value)}
                      disabled={wifiEnc === 'nopass'}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] font-mono text-sm focus:outline-none focus:border-[#7138D8] disabled:bg-[#F7F6FA]"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 items-center">
                  <div>
                    <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                      Security Type
                    </label>
                    <select
                      value={wifiEnc}
                      onChange={(e) => setWifiEnc(e.target.value as 'WPA' | 'WEP' | 'nopass')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFEC] text-sm bg-white"
                    >
                      <option value="WPA">WPA / WPA2 / WPA3</option>
                      <option value="WEP">WEP</option>
                      <option value="nopass">Open Network (No Password)</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium text-[#202027] pt-5">
                    <input
                      type="checkbox"
                      checked={wifiHidden}
                      onChange={(e) => setWifiHidden(e.target.checked)}
                    />
                    Hidden SSID network
                  </label>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#ECE9F4]">
                  <div>
                    <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                      Instructions (English)
                    </label>
                    <textarea
                      rows={2}
                      value={wifiInstrEn}
                      onChange={(e) => setWifiInstrEn(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                        Instructions (French)
                      </label>
                      <textarea
                        rows={2}
                        value={wifiInstrFr}
                        onChange={(e) => setWifiInstrFr(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                        Instructions (Arabic)
                      </label>
                      <textarea
                        rows={2}
                        dir="rtl"
                        value={wifiInstrAr}
                        onChange={(e) => setWifiInstrAr(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-6 py-3 rounded-xl text-sm font-semibold bg-[#7138D8] text-white hover:bg-[#5E2BC0] transition-colors cursor-pointer"
                >
                  Save Wi-Fi & Regenerate QR
                </button>
              </form>

              <div className="lg:col-span-5 rounded-2xl bg-white border border-[#E7E4F0] p-6 flex flex-col items-center">
                <div className="text-xs font-semibold text-[#7138D8] mb-3">
                  Live Auto-Connect Wi-Fi QR Preview
                </div>
                <QrCodeView
                  value={liveWifiQrPayload}
                  title={`Wi-Fi: ${wifiSsid || 'Guest'}`}
                  subtitle={wifiEnc === 'nopass' ? 'Open Network' : `Password: ${wifiPass}`}
                  filename={`${hotel.slug}-wifi-qr`}
                />
              </div>
            </div>
          )}

          {/* QR CODE STUDIO */}
          {activeTab === 'qr' && (
            <div className="grid md:grid-cols-3 gap-6">
              <div className="rounded-2xl bg-white border border-[#E7E4F0] p-6 flex flex-col items-center text-center">
                <div className="text-xs font-semibold text-[#7138D8] mb-3 no-print">
                  Permanent Main Hotel QR
                </div>
                <QrCodeView
                  value={mainHotelUrl}
                  title={hotel.name}
                  subtitle={mainHotelUrl}
                  filename={`${hotel.slug}-main-qr`}
                  size={200}
                />
                <p className="mt-4 text-xs text-[#202027]/65 leading-relaxed no-print">
                  Place in reception, keycard sleeves, and lobby signage. Never changes when you
                  edit hotel details.
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-[#E7E4F0] p-6 flex flex-col items-center text-center">
                <div className="text-xs font-semibold text-[#7138D8] mb-3 no-print">
                  Wi-Fi Auto-Connect QR
                </div>
                <QrCodeView
                  value={liveWifiQrPayload}
                  title={`Wi-Fi: ${wifiSsid}`}
                  subtitle={wifiEnc === 'nopass' ? 'Open Network' : `Key: ${wifiPass}`}
                  filename={`${hotel.slug}-wifi-qr`}
                  size={200}
                />
                <p className="mt-4 text-xs text-[#202027]/65 leading-relaxed no-print">
                  Automatically updates whenever you change your Wi-Fi network credentials.
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-[#E7E4F0] p-6 flex flex-col items-center text-center">
                <div className="text-xs font-semibold text-[#7138D8] mb-3 no-print">
                  Individual Room QR
                </div>
                <div className="w-full mb-3 no-print">
                  <select
                    value={selectedQrRoom}
                    onChange={(e) => setSelectedQrRoom(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2DFEC] text-xs font-mono bg-white"
                  >
                    {workspace.rooms.map((r) => (
                      <option key={r.id} value={r.number}>
                        Room {r.number} — {r.type}
                      </option>
                    ))}
                  </select>
                </div>
                <QrCodeView
                  value={selectedRoomUrl}
                  title={`${hotel.name} · Room ${selectedQrRoom || '101'}`}
                  subtitle={selectedRoomUrl}
                  filename={`${hotel.slug}-room-${selectedQrRoom || '101'}-qr`}
                  size={200}
                />
              </div>
            </div>
          )}

          {/* HOTEL INFO MANAGEMENT */}
          {activeTab === 'info' && infoForm && (
            <form
              onSubmit={handleSaveInfo}
              className="rounded-2xl bg-white border border-[#E7E4F0] p-6 sm:p-8 space-y-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-[#101014]">Property Profile & Hours</h2>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#7138D8] text-white hover:bg-[#5E2BC0] cursor-pointer"
                >
                  Save Changes
                </button>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Hotel Name
                  </label>
                  <input
                    type="text"
                    value={infoForm.name}
                    onChange={(e) => setInfoForm({ ...infoForm, name: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    City / Location
                  </label>
                  <input
                    type="text"
                    value={infoForm.location}
                    onChange={(e) => setInfoForm({ ...infoForm, location: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Logo Monogram / Upload Logo
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={4}
                      value={infoForm.logoText}
                      onChange={(e) => setInfoForm({ ...infoForm, logoText: e.target.value })}
                      className="w-20 px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm font-mono"
                    />
                    <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2DFEC] text-xs font-medium hover:border-[#7138D8] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Upload Logo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleFileUpload(e, (url) => setInfoForm({ ...infoForm, logoImage: url }), 400)
                        }
                      />
                    </label>
                    {infoForm.logoImage && (
                      <button
                        type="button"
                        onClick={() => setInfoForm({ ...infoForm, logoImage: '' })}
                        className="p-2 text-xs text-red-600 cursor-pointer"
                        title="Remove uploaded logo"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Street Address
                  </label>
                  <input
                    type="text"
                    value={infoForm.address}
                    onChange={(e) => setInfoForm({ ...infoForm, address: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Cover Image (Preset or Upload)
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      value={
                        COVER_PRESETS.some((p) => p.url === infoForm.coverImage)
                          ? infoForm.coverImage
                          : ''
                      }
                      onChange={(e) =>
                        e.target.value && setInfoForm({ ...infoForm, coverImage: e.target.value })
                      }
                      className="flex-1 px-3 py-2 rounded-xl border border-[#E2DFEC] text-xs bg-white"
                    >
                      <option value="">Custom Uploaded Image</option>
                      {COVER_PRESETS.map((p) => (
                        <option key={p.url} value={p.url}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#E2DFEC] text-xs font-medium hover:border-[#7138D8] cursor-pointer whitespace-nowrap">
                      <Upload className="w-3.5 h-3.5" />
                      Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleFileUpload(e, (url) => setInfoForm({ ...infoForm, coverImage: url }), 1400)
                        }
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-[#ECE9F4]">
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">Phone</label>
                  <input
                    type="text"
                    value={infoForm.phone}
                    onChange={(e) => setInfoForm({ ...infoForm, phone: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    WhatsApp Digits
                  </label>
                  <input
                    type="text"
                    value={infoForm.whatsapp}
                    onChange={(e) => setInfoForm({ ...infoForm, whatsapp: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Public Email
                  </label>
                  <input
                    type="email"
                    value={infoForm.email}
                    onChange={(e) => setInfoForm({ ...infoForm, email: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Emergency Contact
                  </label>
                  <input
                    type="text"
                    value={infoForm.emergencyContact}
                    onChange={(e) =>
                      setInfoForm({ ...infoForm, emergencyContact: e.target.value })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Check-In Time
                  </label>
                  <input
                    type="text"
                    value={infoForm.checkInTime}
                    onChange={(e) => setInfoForm({ ...infoForm, checkInTime: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Check-Out Time
                  </label>
                  <input
                    type="text"
                    value={infoForm.checkOutTime}
                    onChange={(e) => setInfoForm({ ...infoForm, checkOutTime: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Breakfast Hours
                  </label>
                  <input
                    type="text"
                    value={infoForm.breakfastHours}
                    onChange={(e) => setInfoForm({ ...infoForm, breakfastHours: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Reception Hours
                  </label>
                  <input
                    type="text"
                    value={infoForm.receptionHours}
                    onChange={(e) => setInfoForm({ ...infoForm, receptionHours: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
              </div>

              <div className="grid md:grid-cols-3 gap-4 pt-2 border-t border-[#ECE9F4]">
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Hotel Description (EN)
                  </label>
                  <textarea
                    rows={3}
                    value={infoForm.description.en}
                    onChange={(e) =>
                      setInfoForm({
                        ...infoForm,
                        description: { ...infoForm.description, en: e.target.value },
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Hotel Description (FR)
                  </label>
                  <textarea
                    rows={3}
                    value={infoForm.description.fr}
                    onChange={(e) =>
                      setInfoForm({
                        ...infoForm,
                        description: { ...infoForm.description, fr: e.target.value },
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Hotel Description (AR)
                  </label>
                  <textarea
                    rows={3}
                    dir="rtl"
                    value={infoForm.description.ar}
                    onChange={(e) =>
                      setInfoForm({
                        ...infoForm,
                        description: { ...infoForm.description, ar: e.target.value },
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
              </div>

              <div className="grid md:grid-cols-3 gap-4 pt-2 border-t border-[#ECE9F4]">
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Welcome Message (EN)
                  </label>
                  <textarea
                    rows={2}
                    value={infoForm.welcomeMessage.en}
                    onChange={(e) =>
                      setInfoForm({
                        ...infoForm,
                        welcomeMessage: { ...infoForm.welcomeMessage, en: e.target.value },
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Welcome Message (FR)
                  </label>
                  <textarea
                    rows={2}
                    value={infoForm.welcomeMessage.fr}
                    onChange={(e) =>
                      setInfoForm({
                        ...infoForm,
                        welcomeMessage: { ...infoForm.welcomeMessage, fr: e.target.value },
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Welcome Message (AR)
                  </label>
                  <textarea
                    rows={2}
                    dir="rtl"
                    value={infoForm.welcomeMessage.ar}
                    onChange={(e) =>
                      setInfoForm({
                        ...infoForm,
                        welcomeMessage: { ...infoForm.welcomeMessage, ar: e.target.value },
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-[#ECE9F4] space-y-3">
                <div className="text-xs font-semibold text-[#101014]">Hotel Facilities</div>
                <div className="flex flex-wrap gap-2">
                  {infoForm.facilities.map((fac, idx) => (
                    <div
                      key={idx}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F7F6FA] border border-[#E7E4F0] text-xs"
                    >
                      <span>{fac}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setInfoForm({
                            ...infoForm,
                            facilities: infoForm.facilities.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-[#202027]/50 hover:text-red-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2 max-w-md">
                  <input
                    type="text"
                    value={newFacility}
                    onChange={(e) => setNewFacility(e.target.value)}
                    placeholder="Add facility (e.g. Rooftop Lounge)"
                    className="flex-1 px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newFacility.trim()) return;
                      setInfoForm({
                        ...infoForm,
                        facilities: [...infoForm.facilities, newFacility.trim()],
                      });
                      setNewFacility('');
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#101014] text-white cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* ROOMS MANAGEMENT */}
          {activeTab === 'rooms' && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddRoom}
                className="rounded-2xl bg-white border border-[#E7E4F0] p-5 grid sm:grid-cols-4 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Room Number *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 206"
                    value={newRoomNum}
                    onChange={(e) => setNewRoomNum(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">Floor</label>
                  <input
                    type="text"
                    value={newRoomFloor}
                    onChange={(e) => setNewRoomFloor(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Suite / Category
                  </label>
                  <input
                    type="text"
                    value={newRoomType}
                    onChange={(e) => setNewRoomType(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="py-2.5 px-4 rounded-xl text-xs font-semibold bg-[#7138D8] text-white hover:bg-[#5E2BC0] cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Add Room
                </button>
              </form>

              {editingRoom && (
                <form
                  onSubmit={handleSaveEditRoom}
                  className="rounded-2xl bg-[#F7F6FA] border border-[#7138D8]/40 p-5 grid sm:grid-cols-4 gap-3 items-end"
                >
                  <div>
                    <label className="block text-xs font-medium mb-1">Edit Number</label>
                    <input
                      type="text"
                      required
                      value={editingRoom.number}
                      onChange={(e) =>
                        setEditingRoom({ ...editingRoom, number: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Floor</label>
                    <input
                      type="text"
                      value={editingRoom.floor}
                      onChange={(e) =>
                        setEditingRoom({ ...editingRoom, floor: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Type</label>
                    <input
                      type="text"
                      value={editingRoom.type}
                      onChange={(e) =>
                        setEditingRoom({ ...editingRoom, type: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] text-sm"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold bg-[#101014] text-white cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingRoom(null)}
                      className="py-2 px-3 rounded-xl text-xs border border-[#E2DFEC] bg-white cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="rounded-2xl bg-white border border-[#E7E4F0] overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#ECE9F4] text-xs text-[#202027]/60">
                      <th className="py-3.5 px-5 font-medium">Room</th>
                      <th className="py-3.5 px-4 font-medium">Floor</th>
                      <th className="py-3.5 px-4 font-medium">Type</th>
                      <th className="py-3.5 px-4 font-medium">Status</th>
                      <th className="py-3.5 px-5 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECE9F4]">
                    {workspace.rooms.map((room) => (
                      <tr key={room.id} className="hover:bg-[#F7F6FA]/60">
                        <td className="py-3 px-5 font-mono font-semibold text-[#101014] tabular-nums">
                          {room.number}
                        </td>
                        <td className="py-3 px-4 text-xs">{room.floor}</td>
                        <td className="py-3 px-4 text-sm">{room.type}</td>
                        <td className="py-3 px-4">
                          <select
                            value={room.status}
                            onChange={(e) =>
                              handleRoomStatusChange(room.id, e.target.value as RoomStatus)
                            }
                            className="px-2.5 py-1 rounded-lg border border-[#E2DFEC] text-xs bg-white capitalize"
                          >
                            <option value="available">Available</option>
                            <option value="occupied">Occupied</option>
                            <option value="cleaning">Cleaning</option>
                          </select>
                        </td>
                        <td className="py-3 px-5 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setEditingRoom(room)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[#E2DFEC] hover:border-[#7138D8] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedQrRoom(room.number);
                              setActiveTab('qr');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[#E2DFEC] hover:border-[#7138D8] cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            Room QR
                          </button>

                          {confirmDeleteRoomId === room.id ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteRoom(room.id)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-red-600 text-white cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteRoomId(null)}
                                className="px-2 py-1.5 rounded-lg text-xs border border-[#E2DFEC] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteRoomId(room.id)}
                              aria-label={`Remove room ${room.number}`}
                              className="inline-flex items-center p-1.5 rounded-lg text-[#202027]/50 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SERVICES MANAGEMENT */}
          {activeTab === 'services' && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddService}
                className="rounded-2xl bg-white border border-[#E7E4F0] p-5 grid sm:grid-cols-3 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Custom Service Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Private Yoga Session"
                    value={newSvcTitle}
                    onChange={(e) => setNewSvcTitle(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    placeholder="Short guest summary"
                    value={newSvcDesc}
                    onChange={(e) => setNewSvcDesc(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="py-2.5 px-4 rounded-xl text-xs font-semibold bg-[#7138D8] text-white hover:bg-[#5E2BC0] cursor-pointer"
                >
                  Add Service Card
                </button>
              </form>

              {editingService && (
                <form
                  onSubmit={handleSaveEditService}
                  className="rounded-2xl bg-[#F7F6FA] border border-[#7138D8]/40 p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-semibold">Edit Service Card</div>
                    <button
                      type="button"
                      onClick={() => setEditingService(null)}
                      className="text-xs text-[#202027]/60 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      value={editingService.title.en}
                      onChange={(e) =>
                        setEditingService({
                          ...editingService,
                          title: { ...editingService.title, en: e.target.value },
                        })
                      }
                      placeholder="Title (EN)"
                      className="px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] text-sm"
                    />
                    <input
                      type="text"
                      value={editingService.title.fr}
                      onChange={(e) =>
                        setEditingService({
                          ...editingService,
                          title: { ...editingService.title, fr: e.target.value },
                        })
                      }
                      placeholder="Title (FR)"
                      className="px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] text-sm"
                    />
                    <input
                      type="text"
                      dir="rtl"
                      value={editingService.title.ar}
                      onChange={(e) =>
                        setEditingService({
                          ...editingService,
                          title: { ...editingService.title, ar: e.target.value },
                        })
                      }
                      placeholder="Title (AR)"
                      className="px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] text-sm"
                    />
                  </div>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={editingService.description.en}
                      onChange={(e) =>
                        setEditingService({
                          ...editingService,
                          description: { ...editingService.description, en: e.target.value },
                        })
                      }
                      placeholder="Description (EN)"
                      className="px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] text-sm"
                    />
                    <input
                      type="text"
                      value={editingService.description.fr}
                      onChange={(e) =>
                        setEditingService({
                          ...editingService,
                          description: { ...editingService.description, fr: e.target.value },
                        })
                      }
                      placeholder="Description (FR)"
                      className="px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] text-sm"
                    />
                    <input
                      type="text"
                      dir="rtl"
                      value={editingService.description.ar}
                      onChange={(e) =>
                        setEditingService({
                          ...editingService,
                          description: { ...editingService.description, ar: e.target.value },
                        })
                      }
                      placeholder="Description (AR)"
                      className="px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] text-sm"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] text-xs font-medium cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Upload Thumbnail
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleFileUpload(
                            e,
                            (url) => setEditingService({ ...editingService, imageUrl: url }),
                            600,
                          )
                        }
                      />
                    </label>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#101014] text-white cursor-pointer"
                    >
                      Save Service
                    </button>
                  </div>
                </form>
              )}

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {workspace.services.map((svc) => (
                  <div
                    key={svc.id}
                    className="rounded-2xl bg-white border border-[#E7E4F0] p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-semibold text-[#101014]">{svc.title.en}</h3>
                        <button
                          type="button"
                          onClick={() => handleToggleService(svc)}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                            svc.enabled
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-[#F7F6FA] text-[#202027]/60'
                          }`}
                        >
                          {svc.enabled ? 'Enabled' : 'Disabled'}
                        </button>
                      </div>
                      <p className="mt-1.5 text-xs text-[#202027]/70 leading-relaxed">
                        {svc.description.en}
                      </p>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setEditingService(svc)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#7138D8] hover:underline cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit Details
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* RESTAURANT MENU */}
          {activeTab === 'restaurant' && (
            <div className="space-y-6">
              {/* Categories Management */}
              <div className="rounded-2xl bg-white border border-[#E7E4F0] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-sm font-semibold text-[#101014]">Menu Categories</div>
                  <form onSubmit={handleAddCategory} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="New category name"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-[#E2DFEC] text-xs"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#101014] text-white cursor-pointer"
                    >
                      Add Category
                    </button>
                  </form>
                </div>
                <div className="flex flex-wrap gap-2">
                  {workspace.menuCategories.map((cat) => (
                    <div
                      key={cat.id}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F7F6FA] border border-[#E7E4F0] text-xs font-medium"
                    >
                      <span>{cat.name.en}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat.id)}
                        className="text-[#202027]/45 hover:text-red-600 cursor-pointer"
                        aria-label={`Delete ${cat.name.en}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Add Menu Item */}
              <form
                onSubmit={handleAddMenuItem}
                className="rounded-2xl bg-white border border-[#E7E4F0] p-5 grid sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Dish Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    placeholder="e.g. Chicken Pastilla"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Category
                  </label>
                  <select
                    value={newItemCat}
                    onChange={(e) => setNewItemCat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm bg-white"
                  >
                    {workspace.menuCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Price (MAD)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={newItemPrice}
                    onChange={(e) => setNewItemPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={newItemDesc}
                    onChange={(e) => setNewItemDesc(e.target.value)}
                    placeholder="Ingredients or notes"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Dish Photo
                  </label>
                  <label className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2DFEC] text-xs font-medium hover:border-[#7138D8] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Upload Photo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, setNewItemImage, 800)}
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="py-2.5 px-4 rounded-xl text-xs font-semibold bg-[#7138D8] text-white hover:bg-[#5E2BC0] cursor-pointer"
                >
                  Add Menu Item
                </button>
              </form>

              {editingMenuItem && (
                <form
                  onSubmit={handleSaveEditMenuItem}
                  className="rounded-2xl bg-[#F7F6FA] border border-[#7138D8]/40 p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-semibold">Edit Dish: {editingMenuItem.name.en}</div>
                    <button
                      type="button"
                      onClick={() => setEditingMenuItem(null)}
                      className="text-xs text-[#202027]/60 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-4 gap-3">
                    <input
                      type="text"
                      required
                      value={editingMenuItem.name.en}
                      onChange={(e) =>
                        setEditingMenuItem({
                          ...editingMenuItem,
                          name: { ...editingMenuItem.name, en: e.target.value },
                        })
                      }
                      placeholder="Name (EN)"
                      className="px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] text-sm"
                    />
                    <input
                      type="number"
                      min={0}
                      required
                      value={editingMenuItem.price}
                      onChange={(e) =>
                        setEditingMenuItem({
                          ...editingMenuItem,
                          price: Number(e.target.value),
                        })
                      }
                      className="px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] font-mono text-sm"
                    />
                    <select
                      value={editingMenuItem.categoryId}
                      onChange={(e) =>
                        setEditingMenuItem({ ...editingMenuItem, categoryId: e.target.value })
                      }
                      className="px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] text-sm"
                    >
                      {workspace.menuCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name.en}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] text-xs font-medium cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Replace Photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleFileUpload(
                            e,
                            (url) => setEditingMenuItem({ ...editingMenuItem, imageUrl: url }),
                            800,
                          )
                        }
                      />
                    </label>
                  </div>
                  <div className="flex gap-3">
                    <input
                      type="text"
                      value={editingMenuItem.description.en}
                      onChange={(e) =>
                        setEditingMenuItem({
                          ...editingMenuItem,
                          description: { ...editingMenuItem.description, en: e.target.value },
                        })
                      }
                      placeholder="Description"
                      className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] text-sm"
                    />
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#101014] text-white cursor-pointer"
                    >
                      Save Dish
                    </button>
                  </div>
                </form>
              )}

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {workspace.menuItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-white border border-[#E7E4F0] overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <img
                        src={item.imageUrl}
                        alt={item.name.en}
                        referrerPolicy="no-referrer"
                        className="w-full h-36 object-cover bg-[#F7F6FA]"
                      />
                      <div className="p-4 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[#101014]">{item.name.en}</h3>
                          <span className="font-mono text-xs font-semibold text-[#7138D8] tabular-nums whitespace-nowrap">
                            {item.price} {item.currency}
                          </span>
                        </div>
                        <p className="text-xs text-[#202027]/70">{item.description.en}</p>
                      </div>
                    </div>
                    <div className="px-4 pb-4 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleMenuItem(item)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                            item.active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-[#F7F6FA] text-[#202027]/60'
                          }`}
                        >
                          {item.active ? 'Active' : 'Hidden'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMenuItem(item)}
                          className="p-1.5 rounded-lg border border-[#E2DFEC] text-[#202027]/70 hover:text-[#7138D8] cursor-pointer"
                          aria-label={`Edit ${item.name.en}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {confirmDeleteItemId === item.id ? (
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteMenuItem(item.id)}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-red-600 text-white cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteItemId(null)}
                            className="px-2 py-1 rounded-lg text-xs border border-[#E2DFEC] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteItemId(item.id)}
                          className="p-1.5 text-[#202027]/50 hover:text-red-600 cursor-pointer"
                          aria-label={`Delete ${item.name.en}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SPECIAL OFFERS */}
          {activeTab === 'offers' && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddOffer}
                className="rounded-2xl bg-white border border-[#E7E4F0] p-5 grid sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Offer Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={newOfferTitle}
                    onChange={(e) => setNewOfferTitle(e.target.value)}
                    placeholder="e.g. Couples Spa Retreat"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Price Label
                  </label>
                  <input
                    type="text"
                    value={newOfferPrice}
                    onChange={(e) => setNewOfferPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Valid Until
                  </label>
                  <input
                    type="date"
                    value={newOfferValid}
                    onChange={(e) => setNewOfferValid(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={newOfferDesc}
                    onChange={(e) => setNewOfferDesc(e.target.value)}
                    placeholder="Included perks"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202027]/75 mb-1">
                    Offer Photo
                  </label>
                  <label className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2DFEC] text-xs font-medium hover:border-[#7138D8] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, setNewOfferImage, 900)}
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="py-2.5 px-4 rounded-xl text-xs font-semibold bg-[#7138D8] text-white hover:bg-[#5E2BC0] cursor-pointer"
                >
                  Create Offer
                </button>
              </form>

              {editingOffer && (
                <form
                  onSubmit={handleSaveEditOffer}
                  className="rounded-2xl bg-[#F7F6FA] border border-[#7138D8]/40 p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-semibold">Edit Offer: {editingOffer.title.en}</div>
                    <button
                      type="button"
                      onClick={() => setEditingOffer(null)}
                      className="text-xs text-[#202027]/60 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-4 gap-3">
                    <input
                      type="text"
                      required
                      value={editingOffer.title.en}
                      onChange={(e) =>
                        setEditingOffer({
                          ...editingOffer,
                          title: { ...editingOffer.title, en: e.target.value },
                        })
                      }
                      className="px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] text-sm"
                    />
                    <input
                      type="text"
                      value={editingOffer.priceLabel}
                      onChange={(e) =>
                        setEditingOffer({ ...editingOffer, priceLabel: e.target.value })
                      }
                      className="px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] font-mono text-sm"
                    />
                    <input
                      type="date"
                      value={editingOffer.validUntil}
                      onChange={(e) =>
                        setEditingOffer({ ...editingOffer, validUntil: e.target.value })
                      }
                      className="px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] font-mono text-sm"
                    />
                    <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] text-xs font-medium cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Replace Photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleFileUpload(
                            e,
                            (url) => setEditingOffer({ ...editingOffer, imageUrl: url }),
                            900,
                          )
                        }
                      />
                    </label>
                  </div>
                  <div className="flex gap-3">
                    <input
                      type="text"
                      value={editingOffer.description.en}
                      onChange={(e) =>
                        setEditingOffer({
                          ...editingOffer,
                          description: { ...editingOffer.description, en: e.target.value },
                        })
                      }
                      className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#E2DFEC] text-sm"
                    />
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#101014] text-white cursor-pointer"
                    >
                      Save Offer
                    </button>
                  </div>
                </form>
              )}

              <div className="grid md:grid-cols-3 gap-4">
                {workspace.offers.map((offer) => (
                  <div
                    key={offer.id}
                    className="rounded-2xl bg-white border border-[#E7E4F0] p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-[#7138D8]">
                          {offer.priceLabel}
                        </span>
                        <span className="font-mono text-[#202027]/60 tabular-nums">
                          {offer.validUntil}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-[#101014]">{offer.title.en}</h3>
                      <p className="text-xs text-[#202027]/70">{offer.description.en}</p>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleOffer(offer)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                            offer.active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-[#F7F6FA] text-[#202027]/60'
                          }`}
                        >
                          {offer.active ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingOffer(offer)}
                          className="p-1.5 rounded-lg border border-[#E2DFEC] text-[#202027]/70 hover:text-[#7138D8] cursor-pointer"
                          aria-label={`Edit ${offer.title.en}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {confirmDeleteOfferId === offer.id ? (
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteOffer(offer.id)}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-red-600 text-white cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOfferId(null)}
                            className="px-2 py-1 rounded-lg text-xs border border-[#E2DFEC] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOfferId(offer.id)}
                          className="p-1.5 text-[#202027]/50 hover:text-red-600 cursor-pointer"
                          aria-label={`Delete ${offer.title.en}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TRANSPORT & LOCAL AREA */}
          {activeTab === 'local' && (
            <div className="space-y-8">
              {/* Transportation */}
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-[#101014]">Transportation Contacts</h2>
                <form
                  onSubmit={handleAddTransport}
                  className="rounded-2xl bg-white border border-[#E7E4F0] p-5 grid sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end"
                >
                  <select
                    value={newTrType}
                    onChange={(e) => setNewTrType(e.target.value as TransportationItem['type'])}
                    className="px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm bg-white"
                  >
                    <option value="taxi">Taxi</option>
                    <option value="airport_transfer">Airport Transfer</option>
                    <option value="car_rental">Car Rental</option>
                    <option value="shuttle">Shuttle</option>
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Service title"
                    value={newTrTitle}
                    onChange={(e) => setNewTrTitle(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Phone"
                    value={newTrPhone}
                    onChange={(e) => setNewTrPhone(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm font-mono"
                  />
                  <input
                    type="text"
                    placeholder="WhatsApp digits"
                    value={newTrWhatsapp}
                    onChange={(e) => setNewTrWhatsapp(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm font-mono"
                  />
                  <input
                    type="text"
                    placeholder="Price note"
                    value={newTrPrice}
                    onChange={(e) => setNewTrPrice(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                  <button
                    type="submit"
                    className="py-2.5 px-4 rounded-xl text-xs font-semibold bg-[#7138D8] text-white cursor-pointer"
                  >
                    Add Transport
                  </button>
                </form>

                <div className="grid md:grid-cols-3 gap-4">
                  {workspace.transportation.map((tr) => (
                    <div
                      key={tr.id}
                      className="rounded-2xl bg-white border border-[#E7E4F0] p-5 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-mono text-[#7138D8]">{tr.priceNote}</div>
                        <div className="font-semibold text-[#101014] mt-0.5">{tr.title.en}</div>
                        <div className="text-xs text-[#202027]/70 mt-1">{tr.contactPhone}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteTransport(tr.id)}
                        className="self-end text-xs text-red-600 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Local Attractions */}
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-[#101014]">Local Area Recommendations</h2>
                <form
                  onSubmit={handleAddAttraction}
                  className="rounded-2xl bg-white border border-[#E7E4F0] p-5 grid sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end"
                >
                  <select
                    value={newPlaceCat}
                    onChange={(e) => setNewPlaceCat(e.target.value as LocalAttraction['category'])}
                    className="px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm bg-white"
                  >
                    <option value="attraction">Attraction</option>
                    <option value="restaurant">Restaurant</option>
                    <option value="cafe">Cafe</option>
                    <option value="shopping">Shopping</option>
                    <option value="activity">Activity</option>
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Place name"
                    value={newPlaceName}
                    onChange={(e) => setNewPlaceName(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Distance (e.g. 10 min)"
                    value={newPlaceDist}
                    onChange={(e) => setNewPlaceDist(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Description"
                    value={newPlaceDesc}
                    onChange={(e) => setNewPlaceDesc(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                  <input
                    type="url"
                    placeholder="Google Maps URL (opt)"
                    value={newPlaceMap}
                    onChange={(e) => setNewPlaceMap(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#E2DFEC] text-sm"
                  />
                  <button
                    type="submit"
                    className="py-2.5 px-4 rounded-xl text-xs font-semibold bg-[#101014] text-white hover:bg-[#7138D8] cursor-pointer"
                  >
                    Add Place
                  </button>
                </form>

                <div className="grid md:grid-cols-3 gap-4">
                  {workspace.attractions.map((place) => (
                    <div
                      key={place.id}
                      className="rounded-2xl bg-white border border-[#E7E4F0] p-5 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs text-[#7138D8] capitalize">
                          {place.category} · {place.distance}
                        </div>
                        <div className="font-semibold text-[#101014] mt-0.5">{place.name}</div>
                        <div className="text-xs text-[#202027]/70 mt-1">{place.description.en}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAttraction(place.id)}
                        className="self-end text-xs text-red-600 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* FEEDBACK MANAGEMENT */}
          {activeTab === 'feedback' && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-white border border-[#E7E4F0] p-5">
                  <div className="text-xs text-[#202027]/60">Total Reviews</div>
                  <div className="mt-1 text-2xl font-semibold tabular-nums">
                    {workspace.feedback.length}
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E7E4F0] p-5">
                  <div className="text-xs text-[#202027]/60">Overall Average</div>
                  <div className="mt-1 text-2xl font-semibold text-[#7138D8] tabular-nums">
                    {avgRating} ★
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E7E4F0] p-5">
                  <div className="text-xs text-[#202027]/60">Cleanliness Avg</div>
                  <div className="mt-1 text-2xl font-semibold tabular-nums">
                    {workspace.feedback.length
                      ? (
                          workspace.feedback.reduce((a, b) => a + b.cleanlinessRating, 0) /
                          workspace.feedback.length
                        ).toFixed(1)
                      : '—'}{' '}
                    ★
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E7E4F0] p-5">
                  <div className="text-xs text-[#202027]/60">Staff Hospitality Avg</div>
                  <div className="mt-1 text-2xl font-semibold tabular-nums">
                    {workspace.feedback.length
                      ? (
                          workspace.feedback.reduce((a, b) => a + b.staffRating, 0) /
                          workspace.feedback.length
                        ).toFixed(1)
                      : '—'}{' '}
                    ★
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {workspace.feedback.map((fb) => (
                  <div
                    key={fb.id}
                    className="rounded-2xl bg-white border border-[#E7E4F0] p-5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="font-semibold text-[#101014]">
                        {fb.guestName} · <span className="font-mono">Room {fb.roomNumber}</span>
                      </div>
                      <div className="font-mono text-[#7138D8] tabular-nums">
                        Overall {fb.overallRating}/5 · Clean {fb.cleanlinessRating}/5 · Staff{' '}
                        {fb.staffRating}/5 · Dining {fb.restaurantRating}/5
                      </div>
                    </div>
                    <p className="text-sm text-[#202027]/80 leading-relaxed">{fb.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
