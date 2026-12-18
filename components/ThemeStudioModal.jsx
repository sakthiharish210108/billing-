'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Palette,
  X,
  RotateCcw,
  RefreshCw,
  Check,
  Sparkles,
  Upload,
  Image as ImageIcon,
} from 'lucide-react';
import {
  COLOR_SWATCHES,
  DEFAULT_LOGO_URL,
  DEFAULT_THEME,
  ELECTRIC_ACCENT_SWATCHES,
  THEME_PRESETS,
  getContrastText,
  isValidHexColor,
} from '@/lib/theme';
import { useDomainTheme } from '@/components/ThemeContext';
import { useToast } from '@/components/ToastContext';
import BrandLogo from '@/components/BrandLogo';

export default function ThemeStudioModal({
  open,
  onClose,
  initialTab = 'colors',
  canEditColors = true,
}) {
  const { theme, previewTheme, saveTheme, reloadTheme } = useDomainTheme();
  const { showToast } = useToast();

  const [draft, setDraft] = useState(theme);
  const [activeTab, setActiveTab] = useState(canEditColors ? initialTab : 'logo');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft({
        ...DEFAULT_THEME,
        ...theme,
      });
      setActiveTab(canEditColors ? initialTab : 'logo');
    }
  }, [open, theme, initialTab, canEditColors]);

  if (!open || typeof document === 'undefined') return null;

  async function handleLogoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'glory-bibbls/branding');
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: json.error || 'Logo upload failed.' });
        return;
      }
      updateDraft({
        ...draft,
        logoUrl: json.url,
      });
      showToast({
        type: 'success',
        message: 'Logo uploaded! Click "Apply & Save to Domain" to publish everywhere.',
      });
    } catch {
      showToast({ type: 'error', message: 'Failed to upload brand logo.' });
    } finally {
      setUploadingLogo(false);
    }
  }

  function updateDraft(next) {
    setDraft(next);
    previewTheme(next);
  }

  function handleColorChange(field, rawValue) {
    const val = rawValue.startsWith('#') ? rawValue : `#${rawValue}`;
    const updated = {
      ...draft,
      presetName: 'Custom 60-30-10 Palette',
      [field]: val.toUpperCase(),
    };
    setDraft(updated);
    if (isValidHexColor(val)) {
      previewTheme(updated);
    }
  }

  function handleSelectPreset(preset) {
    updateDraft({
      ...draft,
      presetName: preset.presetName,
      primary60: preset.primary60,
      secondary30: preset.secondary30,
      accent10: preset.accent10,
    });
  }

  function handleSwapColors() {
    updateDraft({
      ...draft,
      presetName: 'Custom 60-30-10 Palette',
      primary60: draft.secondary30,
      secondary30: draft.primary60,
    });
  }

  async function handleCloseWithoutSaving() {
    await reloadTheme();
    onClose();
  }

  async function handleSave() {
    if (
      !isValidHexColor(draft.primary60) ||
      !isValidHexColor(draft.secondary30) ||
      !isValidHexColor(draft.accent10)
    ) {
      showToast({
        type: 'error',
        message: 'Enter valid 6-digit hex colors (e.g. #0F172A).',
      });
      return;
    }
    setSaving(true);
    try {
      const payload = canEditColors
        ? draft
        : {
            logoUrl: draft.logoUrl,
            logoShape: draft.logoShape,
            logoFit: draft.logoFit,
          };
      const result = await saveTheme(payload);
      if (!result.ok) {
        showToast({ type: 'error', message: result.error });
        return;
      }
      showToast({
        type: 'success',
        message:
          result.message || 'Web logo & theme saved for GLORY BIBLE!',
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return createPortal(
    <div className="no-print fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white text-slate-900 rounded-3xl shadow-2xl border border-slate-200 max-w-3xl w-full overflow-hidden my-auto">
        {/* Header */}
        <div
          className="px-6 py-4 flex items-center justify-between border-b border-slate-200"
          style={{
            backgroundColor: draft.secondary30,
            color: getContrastText(draft.secondary30),
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="h-9 w-9 rounded-xl flex items-center justify-center shadow"
              style={{
                backgroundColor: draft.accent10,
                color: getContrastText(draft.accent10),
              }}
            >
              <Palette className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold">
                {canEditColors
                  ? 'Domain Theme & Web Logo Studio'
                  : 'Customize Web Page Logo'}
              </h3>
              <p className="text-xs opacity-80">
                {canEditColors
                  ? 'Customize 60-30-10 colors, electric accents, and web store logo'
                  : 'Upload a new web page logo or customize its shape for GLORY BIBLE'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseWithoutSaving}
            className="rounded-lg p-1.5 opacity-80 hover:opacity-100"
            aria-label="Close theme customizer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab Bar */}
        {canEditColors && (
          <div className="px-6 pt-4 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('colors')}
              className={`inline-flex items-center gap-1.5 rounded-t-xl px-4 py-2 text-xs font-bold border border-b-0 transition ${
                activeTab === 'colors'
                  ? 'bg-white text-slate-900 border-slate-200 shadow-sm'
                  : 'bg-transparent text-slate-500 border-transparent hover:text-slate-800'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              Domain Colors (60·30·10)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('logo')}
              className={`inline-flex items-center gap-1.5 rounded-t-xl px-4 py-2 text-xs font-bold border border-b-0 transition ${
                activeTab === 'logo'
                  ? 'bg-white text-slate-900 border-slate-200 shadow-sm'
                  : 'bg-transparent text-slate-500 border-transparent hover:text-slate-800'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Web Page Logo
            </button>
          </div>
        )}

        <div className="p-6 space-y-6 max-h-[72vh] overflow-y-auto">
          {activeTab === 'logo' ? (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 flex flex-col sm:flex-row items-center gap-6">
                <div className="flex items-center gap-4">
                  <BrandLogo
                    size="lg"
                    previewUrl={draft.logoUrl}
                    previewShape={draft.logoShape}
                    previewFit={draft.logoFit}
                  />
                  <BrandLogo
                    size="md"
                    previewUrl={draft.logoUrl}
                    previewShape={draft.logoShape}
                    previewFit={draft.logoFit}
                  />
                </div>
                <div className="flex-1 space-y-2.5 text-center sm:text-left">
                  <p className="text-sm font-extrabold text-slate-900">
                    Live Store Logo Preview
                  </p>
                  <p className="text-xs text-slate-500">
                    Updates Sidebar, Login Portal, and Print GST Invoices across GLORY BIBLE.
                  </p>
                  <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
                    <label className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-bold cursor-pointer shadow-sm transition">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingLogo ? 'Uploading Logo...' : 'Upload New Logo'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft({
                          ...draft,
                          logoUrl: DEFAULT_LOGO_URL,
                          logoShape: 'circle',
                          logoFit: 'cover',
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Default Logo
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5">
                  <p className="text-xs font-extrabold text-slate-900">
                    Logo Frame Shape
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      ['circle', 'Circle'],
                      ['rounded', 'Rounded'],
                      ['square', 'Square'],
                    ].map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => updateDraft({ ...draft, logoShape: val })}
                        className={`rounded-xl border py-2 text-xs font-bold transition ${
                          (draft.logoShape || 'circle') === val
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5">
                  <p className="text-xs font-extrabold text-slate-900">
                    Image Fit Style
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      ['cover', 'Fill Frame'],
                      ['contain', 'Fit Whole Image'],
                    ].map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => updateDraft({ ...draft, logoFit: val })}
                        className={`rounded-xl border py-2 text-xs font-bold transition ${
                          (draft.logoFit || 'cover') === val
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4 space-y-2">
                <label className="block text-xs font-extrabold text-slate-900">
                  Or Paste Logo Image URL
                </label>
                <input
                  type="text"
                  value={draft.logoUrl || ''}
                  onChange={(e) =>
                    updateDraft({ ...draft, logoUrl: e.target.value })
                  }
                  placeholder="/images/glory-bible-logo.jpg or https://..."
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-mono outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>
            </div>
          ) : (
            <>
          {/* 60-30-10 Proportional Preview Bar */}
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-2">
              <span>Live 60% / 30% / 10% Visual Balance</span>
              <button
                type="button"
                onClick={handleSwapColors}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-3 w-3" />
                Swap 60% ↔ 30%
              </button>
            </div>
            <div className="h-11 rounded-2xl overflow-hidden flex border border-slate-200 shadow-sm text-xs font-bold">
              <div
                className="flex items-center justify-center transition-all"
                style={{
                  width: '60%',
                  backgroundColor: draft.primary60,
                  color: getContrastText(draft.primary60),
                }}
              >
                Main 60%
              </div>
              <div
                className="flex items-center justify-center transition-all"
                style={{
                  width: '30%',
                  backgroundColor: draft.secondary30,
                  color: getContrastText(draft.secondary30),
                }}
              >
                Second 30%
              </div>
              <div
                className="flex items-center justify-center transition-all"
                style={{
                  width: '10%',
                  backgroundColor: draft.accent10,
                  color: getContrastText(draft.accent10),
                }}
              >
                10%
              </div>
            </div>
          </div>

          {/* 2+1 Reference Presets */}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
              <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
              2 + 1 Reference Palettes (Click to Preview)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {THEME_PRESETS.map((preset) => {
                const active =
                  draft.primary60.toUpperCase() === preset.primary60 &&
                  draft.secondary30.toUpperCase() === preset.secondary30 &&
                  draft.accent10.toUpperCase() === preset.accent10;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`text-left rounded-2xl border p-3 transition ${
                      active
                        ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-200'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-1">
                        <span
                          className="h-5 w-7 rounded-md border border-slate-300"
                          style={{ backgroundColor: preset.primary60 }}
                          title="60% Main"
                        />
                        <span
                          className="h-5 w-5 rounded-md border border-slate-300"
                          style={{ backgroundColor: preset.secondary30 }}
                          title="30% Secondary"
                        />
                        <span
                          className="h-5 w-3.5 rounded-md border border-slate-300"
                          style={{ backgroundColor: preset.accent10 }}
                          title="10% Accent"
                        />
                      </div>
                      <span className="text-[10px] font-bold uppercase rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                        {preset.tag}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-900 leading-snug">
                      {preset.presetName}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Full Custom 3-Slot Color Pickers */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <ColorSlotEditor
              title="1. Main Color (60%)"
              subtitle="App Canvas & Primary Surface"
              value={draft.primary60}
              onChange={(hex) => handleColorChange('primary60', hex)}
            />
            <ColorSlotEditor
              title="2. Secondary (30%)"
              subtitle="Sidebar, Header & Banners"
              value={draft.secondary30}
              onChange={(hex) => handleColorChange('secondary30', hex)}
            />
            <ColorSlotEditor
              title="3. Electric Accent (10%)"
              subtitle="Active Nav, Buttons & Electric Highlights"
              value={draft.accent10}
              onChange={(hex) => handleColorChange('accent10', hex)}
              electricSwatches={ELECTRIC_ACCENT_SWATCHES}
            />
          </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              activeTab === 'logo' || !canEditColors
                ? updateDraft({
                    ...draft,
                    logoUrl: DEFAULT_LOGO_URL,
                    logoShape: 'circle',
                    logoFit: 'cover',
                  })
                : handleSelectPreset(DEFAULT_THEME)
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {activeTab === 'logo' || !canEditColors
              ? 'Reset Default Logo'
              : 'Reset Default'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCloseWithoutSaving}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving || uploadingLogo}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold shadow-md transition disabled:opacity-60"
              style={{
                backgroundColor: draft.accent10,
                color: getContrastText(draft.accent10),
              }}
            >
              <Check className="h-4 w-4" />
              {saving ? 'Saving...' : 'Apply & Save to Web'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

function ColorSlotEditor({ title, subtitle, value, onChange, electricSwatches = null }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <div>
        <p className="text-xs font-extrabold text-slate-900">{title}</p>
        <p className="text-[11px] text-slate-500">{subtitle}</p>
      </div>

      <div className="flex items-center gap-2">
        <input
          type="color"
          value={isValidHexColor(value) ? value : '#000000'}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 w-12 rounded-xl border border-slate-300 bg-white cursor-pointer p-0.5 shrink-0"
          aria-label={`${title} color picker`}
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={7}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono font-bold uppercase outline-none focus:border-indigo-500"
        />
      </div>

      {electricSwatches && (
        <div className="space-y-1.5">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-violet-700">
            Electric Accent Picks
          </p>
          <div className="grid grid-cols-8 gap-1.5">
            {electricSwatches.map((swatch) => {
              const selected = value.toUpperCase() === swatch.hex.toUpperCase();
              return (
                <button
                  key={`el-${swatch.hex}`}
                  type="button"
                  onClick={() => onChange(swatch.hex)}
                  title={`${swatch.name} (${swatch.hex})`}
                  className={`h-6 w-full rounded-md border transition ${
                    selected
                      ? 'ring-2 ring-slate-900 ring-offset-1 scale-105 border-white'
                      : 'border-slate-300 hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-8 gap-1.5">
        {COLOR_SWATCHES.map((swatch) => {
          const selected = value.toUpperCase() === swatch.hex.toUpperCase();
          return (
            <button
              key={swatch.hex}
              type="button"
              onClick={() => onChange(swatch.hex)}
              title={`${swatch.name} (${swatch.hex})`}
              className={`h-6 w-full rounded-md border transition ${
                selected
                  ? 'ring-2 ring-indigo-600 ring-offset-1 scale-105 border-white'
                  : 'border-slate-300 hover:scale-105'
              }`}
              style={{ backgroundColor: swatch.hex }}
            />
          );
        })}
      </div>
    </div>
  );
}
