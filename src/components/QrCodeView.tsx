import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { downloadDataUrlPng, generateQrDataUrl } from '../lib/qr.ts';

interface QrCodeViewProps {
  value: string;
  title: string;
  subtitle?: string;
  filename: string;
  size?: number;
  compact?: boolean;
}

export function QrCodeView({
  value,
  title,
  subtitle,
  filename,
  size = 220,
  compact = false,
}: QrCodeViewProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [printingThis, setPrintingThis] = useState(false);

  useEffect(() => {
    let active = true;
    generateQrDataUrl(value, size * 2)
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  const handlePrint = () => {
    setPrintingThis(true);
    setTimeout(() => {
      window.print();
      setTimeout(() => setPrintingThis(false), 300);
    }, 60);
  };

  return (
    <div className="flex flex-col items-center">
      <div
        className={`bg-white border border-[#E7E4F0] rounded-2xl flex items-center justify-center ${
          compact ? 'p-3' : 'p-5'
        }`}
      >
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={title}
            style={{ width: size, height: size }}
            className="block rounded-lg"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div
            style={{ width: size, height: size }}
            className="bg-[#F7F6FA] rounded-lg animate-pulse"
          />
        )}
      </div>

      {!compact && (
        <div className="mt-4 text-center max-w-xs">
          <div className="text-sm font-semibold text-[#101014]">{title}</div>
          {subtitle && (
            <div className="mt-1 text-xs text-[#202027]/65 font-mono break-all">{subtitle}</div>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 no-print">
        <button
          type="button"
          onClick={() => dataUrl && downloadDataUrlPng(dataUrl, filename)}
          disabled={!dataUrl}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#101014] text-white hover:bg-[#7138D8] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Download PNG
        </button>
        <button
          type="button"
          onClick={handlePrint}
          disabled={!dataUrl}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border border-[#E2DFEC] text-[#101014] hover:border-[#7138D8] hover:text-[#7138D8] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Printer className="w-3.5 h-3.5" />
          Print Card
        </button>
      </div>

      {/* Isolated Print Overlay for this exact QR plaque */}
      {printingThis && dataUrl && (
        <div className="hidden print-only fixed inset-0 z-50 bg-white flex flex-col items-center justify-center p-12 text-center">
          <div className="border-2 border-[#101014] rounded-3xl p-10 max-w-md w-full space-y-5">
            <div className="text-xs font-semibold tracking-[0.2em] uppercase text-[#7138D8]">
              KAVRA Digital Concierge
            </div>
            <h2 className="text-2xl font-semibold text-[#101014]">{title}</h2>
            <div className="flex justify-center">
              <img
                src={dataUrl}
                alt={title}
                className="w-64 h-64 block"
                referrerPolicy="no-referrer"
              />
            </div>
            {subtitle && (
              <div className="text-xs font-mono text-[#202027]/75 break-all">{subtitle}</div>
            )}
            <div className="text-xs text-[#202027]/60 pt-2 border-t border-[#ECE9F4]">
              Point your smartphone camera to scan — no app required.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
