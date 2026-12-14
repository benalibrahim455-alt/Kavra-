import { useCallback, useEffect, useState } from 'react';
import { AuthPortal } from './components/AuthPortal.tsx';
import { GuestConcierge } from './components/GuestConcierge.tsx';
import { HotelAdminDashboard } from './components/HotelAdminDashboard.tsx';
import { MarketingSite } from './components/MarketingSite.tsx';
import { SuperAdminDashboard } from './components/SuperAdminDashboard.tsx';
import type { LanguageCode, SafeUser } from './types/kavra.ts';

type RouteState =
  | { view: 'marketing' }
  | { view: 'guest'; slug: string; room?: string }
  | { view: 'auth'; mode: 'hotel' | 'super_admin' | 'register' }
  | { view: 'hotel_admin' }
  | { view: 'super_admin' };

function parseLocation(): RouteState {
  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);

  const hotelMatch = path.match(/^\/hotel\/([^/]+)\/?$/);
  if (hotelMatch) {
    return {
      view: 'guest',
      slug: decodeURIComponent(hotelMatch[1]),
      room: params.get('room') || undefined,
    };
  }
  if (path === '/super-admin') {
    return { view: 'super_admin' };
  }
  if (path === '/admin') {
    return { view: 'hotel_admin' };
  }
  if (path === '/login') {
    const m = params.get('mode');
    return {
      view: 'auth',
      mode: m === 'super_admin' || m === 'register' ? m : 'hotel',
    };
  }
  return { view: 'marketing' };
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() => parseLocation());
  const [lang, setLang] = useState<LanguageCode>('en');
  const [authToken, setAuthToken] = useState<string>('');
  const [currentUser, setCurrentUser] = useState<SafeUser | null>(null);

  const navigate = useCallback((nextPath: string, nextRoute: RouteState) => {
    window.history.pushState({}, '', nextPath);
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(parseLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const handleOpenGuest = (slug = 'royal-palace') => {
    navigate(`/hotel/${slug}`, { view: 'guest', slug });
  };

  const handleOpenAuth = (mode: 'hotel' | 'super_admin' | 'register' = 'hotel') => {
    if (authToken && currentUser) {
      if (mode === 'super_admin' && currentUser.role === 'super_admin') {
        navigate('/super-admin', { view: 'super_admin' });
        return;
      }
      if (mode === 'hotel' && currentUser.role === 'hotel_admin') {
        navigate('/admin', { view: 'hotel_admin' });
        return;
      }
    }
    navigate(`/login?mode=${mode}`, { view: 'auth', mode });
  };

  const handleAuthenticated = (token: string, user: SafeUser) => {
    setAuthToken(token);
    setCurrentUser(user);
    if (user.role === 'super_admin') {
      navigate('/super-admin', { view: 'super_admin' });
    } else {
      navigate('/admin', { view: 'hotel_admin' });
    }
  };

  const handleLogout = () => {
    setAuthToken('');
    setCurrentUser(null);
    navigate('/', { view: 'marketing' });
  };

  if (route.view === 'guest') {
    return (
      <GuestConcierge
        slug={route.slug}
        initialRoom={route.room}
        onExitGuest={() => navigate('/', { view: 'marketing' })}
      />
    );
  }

  if (route.view === 'super_admin') {
    if (!authToken || !currentUser || currentUser.role !== 'super_admin') {
      return (
        <AuthPortal
          initialMode="super_admin"
          lang={lang}
          onBack={() => navigate('/', { view: 'marketing' })}
          onAuthenticated={handleAuthenticated}
        />
      );
    }
    return (
      <SuperAdminDashboard
        token={authToken}
        user={currentUser}
        onLogout={handleLogout}
        onPreviewHotel={handleOpenGuest}
      />
    );
  }

  if (route.view === 'hotel_admin') {
    if (!authToken || !currentUser) {
      return (
        <AuthPortal
          initialMode="hotel"
          lang={lang}
          onBack={() => navigate('/', { view: 'marketing' })}
          onAuthenticated={handleAuthenticated}
        />
      );
    }
    if (currentUser.role === 'super_admin') {
      return (
        <SuperAdminDashboard
          token={authToken}
          user={currentUser}
          onLogout={handleLogout}
          onPreviewHotel={handleOpenGuest}
        />
      );
    }
    return (
      <HotelAdminDashboard
        token={authToken}
        user={currentUser}
        onLogout={handleLogout}
        onPreviewGuest={handleOpenGuest}
      />
    );
  }

  if (route.view === 'auth') {
    return (
      <AuthPortal
        initialMode={route.mode}
        lang={lang}
        onBack={() => navigate('/', { view: 'marketing' })}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <MarketingSite
      lang={lang}
      onChangeLang={setLang}
      onOpenGuestDemo={handleOpenGuest}
      onOpenAuth={handleOpenAuth}
    />
  );
}
