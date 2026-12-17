'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, QrCode } from 'lucide-react';

export default function QrCodeBox({
  value,
  title = 'GLORY BIBLE QR',
  subtitle = '',
  size = 160,
  downloadName = 'glory-bible-qr.png',
}) {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    let active = true;
    if (!value) {
      setDataUrl('');
      return () => {
        active = false;
      };
    }

    QRCode.toDataURL(String(value), {
      width: size * 2,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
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

  function handleDownload() {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = downloadName;
    a.click();
  }

  return (
    <div className="inline-flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
      {dataUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={dataUrl}
          alt={title}
          style={{ width: size, height: size }}
          className="rounded-xl border border-slate-100"
        />
      ) : (
        <div
          style={{ width: size, height: size }}
          className="rounded-xl bg-slate-100 flex items-center justify-center text-slate-400"
        >
          <QrCode className="h-8 w-8" />
        </div>
      )}
      {title && (
        <p className="text-xs font-bold text-slate-900 mt-2 text-center">
          {title}
        </p>
      )}
      {subtitle && (
        <p className="text-[10px] font-mono text-slate-500 text-center max-w-[180px] truncate">
          {subtitle}
        </p>
      )}
      {dataUrl && (
        <button
          type="button"
          onClick={handleDownload}
          className="mt-2 inline-flex items-center gap-1 rounded-lg bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition"
        >
          <Download className="h-3 w-3" />
          Download QR
        </button>
      )}
    </div>
  );
}
