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
  onPrint?: () => void;
}

export function QrCodeView({
  value,
  title,
  subtitle,
  filename,
  size = 220,
  compact = false,
  onPrint,
}: QrCodeViewProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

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
    if (onPrint) {
      onPrint();
      return;
    }
    window.print();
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
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border border-[#E2DFEC] text-[#101014] hover:border-[#7138D8] hover:text-[#7138D8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Printer className="w-3.5 h-3.5" />
          Print Card
        </button>
      </div>
    </div>
  );
}
