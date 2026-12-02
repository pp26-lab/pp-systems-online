'use client';
// Shared pieces for the back office (operator console). Thai UI, quiet surfaces, status in
// words + colour. Kept separate from the shop app's components (which depend on its language
// context). Colours reuse the product tokens: ink, primary, line, canvas, success/warning/danger.
import { useEffect } from 'react';

// ---- status of a licence -----------------------------------------------------------------

export const SOON_DAYS = 30;

export function daysLeft(expires_at) {
  if (!expires_at) return null; // no end date = never expires
  const ms = new Date(expires_at).getTime() - Date.now();
  return Math.ceil(ms / 86400000);
}

// One health verdict used everywhere, so the dashboard, list and badges always agree.
export function licenseHealth(l) {
  const d = daysLeft(l.expires_at);
  if (l.status === 'revoked') return { key: 'revoked', label: 'ยกเลิกแล้ว', tone: 'danger' };
  if (l.status === 'suspended') return { key: 'suspended', label: 'ระงับชั่วคราว', tone: 'slate' };
  if (d !== null && d < 0) return { key: 'expired', label: 'หมดอายุแล้ว', tone: 'danger' };
  if (d !== null && d <= SOON_DAYS) return { key: 'soon', label: `ใกล้หมดอายุ (${d} วัน)`, tone: 'warning' };
  return { key: 'active', label: 'ใช้งานได้', tone: 'success' };
}

export function machinesFull(l) {
  const max = Number(l.max_machines) || 0;
  return max > 0 && (Number(l.active_machines) || 0) >= max;
}

// ---- small UI ----------------------------------------------------------------------------

const TONE = {
  success: 'bg-[#E4F3EC] text-[#0B6B49]',
  warning: 'bg-[#FDF0DC] text-[#8A4B00]',
  danger: 'bg-[#FBE4E4] text-[#A12626]',
  slate: 'bg-slate-100 text-slate-600',
  navy: 'bg-gold-soft text-primary-dark',
  plain: 'bg-canvas text-slate-600',
};

export function Pill({ tone = 'plain', children, className = '' }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${TONE[tone] || TONE.plain} ${className}`}>{children}</span>;
}

export function Card({ title, note, action, children, className = '', pad = true }) {
  return (
    <section className={`rounded-2xl bg-white border border-line ${className}`}>
      {(title || action) && (
        <div className="flex items-start justify-between gap-3 px-5 pt-4">
          <div>
            {title && <h2 className="font-bold text-ink">{title}</h2>}
            {note && <p className="mt-0.5 text-sm text-slate-500">{note}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={pad ? 'p-5' : ''}>{children}</div>
    </section>
  );
}

const BTN = {
  primary: 'bg-primary text-white hover:bg-primary-dark',
  ghost: 'text-ink hover:bg-canvas',
  outline: 'border border-line text-ink hover:bg-canvas',
  danger: 'text-danger hover:bg-[#FBE4E4]',
  dangerSolid: 'bg-danger text-white hover:brightness-95',
};

export function Button({ tone = 'primary', size = 'md', className = '', children, ...props }) {
  const sz = size === 'sm' ? 'min-h-9 px-3 text-sm' : 'min-h-11 px-4 text-sm';
  return (
    <button {...props} className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-colors disabled:opacity-40 disabled:pointer-events-none ${sz} ${BTN[tone] || BTN.primary} ${className}`}>
      {children}
    </button>
  );
}

export const inputCls = 'w-full min-h-11 px-3.5 rounded-xl border border-line bg-white text-ink placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50';

export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="block text-sm font-semibold text-ink mb-1.5">{label}</span>}
      {children}
      {hint && <span className="block text-xs text-slate-500 mt-1">{hint}</span>}
    </label>
  );
}

export function Modal({ open, onClose, title, note, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = e => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  const w = size === 'lg' ? 'max-w-2xl' : size === 'sm' ? 'max-w-sm' : 'max-w-lg';
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/40 p-0 sm:p-4" onMouseDown={e => e.target === e.currentTarget && onClose?.()}>
      <div className={`w-full ${w} max-h-[92vh] overflow-auto rounded-t-2xl sm:rounded-2xl bg-white shadow-xl`}>
        <div className="flex items-start justify-between gap-3 px-5 sm:px-6 pt-5">
          <div>
            <h2 className="text-lg font-bold text-ink">{title}</h2>
            {note && <p className="mt-0.5 text-sm text-slate-500">{note}</p>}
          </div>
          <button onClick={onClose} aria-label="ปิด" className="w-9 h-9 -mr-1 flex items-center justify-center rounded-full text-slate-400 hover:bg-canvas hover:text-ink">
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <div className="px-5 sm:px-6 py-5">{children}</div>
        {footer && <div className="px-5 sm:px-6 py-4 border-t border-line flex flex-wrap justify-end gap-2 bg-canvas/40 rounded-b-2xl">{footer}</div>}
      </div>
    </div>
  );
}

// A copy-to-clipboard chip for license keys and other codes.
export function CopyCode({ value, className = '' }) {
  return (
    <button type="button" title="คัดลอก"
      onClick={() => { navigator.clipboard?.writeText(value); }}
      className={`group inline-flex items-center gap-1.5 font-mono text-xs text-ink hover:text-primary ${className}`}>
      <span className="truncate">{value}</span>
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0 text-slate-400 group-hover:text-primary" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h8" /></svg>
    </button>
  );
}

export function EmptyState({ title, text, action }) {
  return (
    <div className="py-14 text-center">
      <p className="font-semibold text-ink">{title}</p>
      {text && <p className="mt-1 text-sm text-slate-500 max-w-sm mx-auto">{text}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Toast({ msg }) {
  if (!msg) return null;
  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-lg"
      style={{ background: msg.ok === false ? 'var(--color-danger)' : 'var(--color-ink)' }} role="status">
      {msg.text}
    </div>
  );
}
