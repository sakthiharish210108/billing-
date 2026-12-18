'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Cake,
  Gift,
  MessageCircle,
  Copy,
  Check,
  Sparkles,
} from 'lucide-react';
import { useToast } from '@/components/ToastContext';

const OFFER_PRESETS = [
  '10% OFF on Any Bible or Study Book',
  '15% OFF Birthday Special on Total Bill',
  '₹200 Flat Birthday Gift Discount (Min ₹1,000)',
  'Free Scripture Bookmark + 5% OFF',
  'Buy 1 Christian Gift, Get 50% OFF on 2nd',
];

const VALIDITY_OPTIONS = [
  'Valid Today Only',
  'Valid for 7 Days from Today',
  'Valid All Through Your Birthday Month',
];

function formatWaPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

function buildDefaultMessage(name, offerText, validityText) {
  const customerName = name || 'Dear Friend';
  return [
    `🎉 *Happy Birthday ${customerName}!* 🎂`,
    '',
    `Wishing you a blessed, joyful, and grace-filled year ahead from *GLORY BIBLE*!`,
    '',
    `🎁 *Your Special Birthday Offer:* ${offerText}`,
    `⏳ ${validityText}`,
    '',
    `Visit GLORY BIBLE or show this message at our billing counter to claim your birthday gift. God bless you! 🙏`,
  ].join('\n');
}

export default function BirthdayWishModal({ customer, onClose }) {
  const { showToast } = useToast();

  const [selectedOffer, setSelectedOffer] = useState(OFFER_PRESETS[0]);
  const [customOffer, setCustomOffer] = useState('');
  const [validity, setValidity] = useState(VALIDITY_OPTIONS[1]);
  const [messageText, setMessageText] = useState('');
  const [copied, setCopied] = useState(false);

  const activeOffer = customOffer.trim() || selectedOffer;

  useEffect(() => {
    if (!customer) return;
    setMessageText(
      buildDefaultMessage(customer.name, activeOffer, validity)
    );
  }, [customer, activeOffer, validity]);

  const waUrl = useMemo(() => {
    if (!customer) return '#';
    const waPhone = formatWaPhone(customer.phone);
    const encoded = encodeURIComponent(messageText);
    return waPhone
      ? `https://wa.me/${waPhone}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
  }, [customer, messageText]);

  if (!customer || typeof document === 'undefined') return null;

  function handleCopy() {
    navigator.clipboard?.writeText(messageText);
    setCopied(true);
    showToast({ type: 'success', message: 'Birthday message copied!' });
    setTimeout(() => setCopied(false), 1800);
  }

  return createPortal(
    <div className="no-print fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white text-slate-900 rounded-3xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden my-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-indigo-800 text-white px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <Cake className="h-5 w-5 text-amber-300" />
            </div>
            <div>
              <h3 className="text-base font-extrabold">
                Send WhatsApp Birthday Wish &amp; Offer
              </h3>
              <p className="text-xs opacity-85">
                To: <strong>{customer.name}</strong> · {customer.phone || 'No phone'}
                {customer.formattedDob ? ` · ${customer.formattedDob}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 bg-white/10 hover:bg-white/20"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[78vh] overflow-y-auto">
          {/* 1. Choose Offer Preset */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-2">
              <Gift className="h-3.5 w-3.5 text-rose-600" />
              1. Choose Birthday Offer
            </label>
            <div className="flex flex-wrap gap-1.5">
              {OFFER_PRESETS.map((offer) => {
                const active = !customOffer.trim() && selectedOffer === offer;
                return (
                  <button
                    key={offer}
                    type="button"
                    onClick={() => {
                      setCustomOffer('');
                      setSelectedOffer(offer);
                    }}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition text-left ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:border-emerald-300'
                    }`}
                  >
                    {offer}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Custom Offer Input & Validity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 mb-1">
                <Sparkles className="h-3 w-3 text-amber-500" />
                Or Type Custom Offer
              </label>
              <input
                type="text"
                value={customOffer}
                onChange={(e) => setCustomOffer(e.target.value)}
                placeholder="e.g. 20% OFF on Tamil Study Bible"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Offer Validity
              </label>
              <select
                value={validity}
                onChange={(e) => setValidity(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-emerald-500"
              >
                {VALIDITY_OPTIONS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 3. Live Editable WhatsApp Message */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">
                WhatsApp Message Preview (Editable)
              </label>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:underline"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy Text
                  </>
                )}
              </button>
            </div>
            <textarea
              rows={7}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-800 outline-none focus:bg-white focus:border-emerald-500"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600"
          >
            Close
          </button>

          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              showToast({
                type: 'success',
                message: `Opening WhatsApp wish with "${activeOffer}" for ${customer.name}`,
              })
            }
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 text-xs sm:text-sm font-bold shadow-md transition"
          >
            <MessageCircle className="h-4 w-4" />
            Send Birthday Offer on WhatsApp
          </a>
        </div>
      </div>
    </div>,
    document.body
  );
}
