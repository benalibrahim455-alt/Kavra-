import QRCode from 'qrcode';

function escapeWifiField(val: string): string {
  return val.replace(/([\\;,:"])/g, '\\$1');
}

export function buildWifiQrPayload(params: {
  ssid: string;
  password: string;
  encryption: 'WPA' | 'WEP' | 'nopass';
  hidden?: boolean;
}): string {
  const ssid = escapeWifiField(params.ssid);
  const pass = params.encryption === 'nopass' ? '' : escapeWifiField(params.password);
  const hidden = params.hidden ? 'true' : 'false';
  return `WIFI:T:${params.encryption};S:${ssid};P:${pass};H:${hidden};;`;
}

export function getHotelGuestUrl(slug: string, roomNumber?: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://kavra.com';
  const base = `${origin}/hotel/${encodeURIComponent(slug)}`;
  return roomNumber ? `${base}?room=${encodeURIComponent(roomNumber)}` : base;
}

export async function generateQrDataUrl(value: string, size = 320): Promise<string> {
  return QRCode.toDataURL(value, {
    width: size,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#101014',
      light: '#FFFFFF',
    },
  });
}

export function downloadDataUrlPng(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
