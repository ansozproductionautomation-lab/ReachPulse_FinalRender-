import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Printer, Receipt, RefreshCw, RotateCcw, TriangleAlert } from 'lucide-react';
import { API_BASE } from '../lib/apiBase';

// Meta WhatsApp Business Platform, India rate card (per delivered message, before GST).
// Rates change about twice a year: edit them in the table below if Meta updates them.
const DEFAULT_SETTINGS = { marketing: 0.8631, utility: 0.115, authentication: 0.115, service: 0.115, gst: 18 };

const CATEGORIES = [
  { id: 'marketing', label: 'Marketing', hint: 'Offers, promotions, cart reminders' },
  { id: 'utility', label: 'Utility', hint: 'Order confirmations, delivery updates' },
  { id: 'authentication', label: 'Authentication', hint: 'OTP / login codes' },
  { id: 'service', label: 'Service', hint: 'Chat replies (1,000 free per month)' }
];

const RATES_KEY = 'reachpulse_billing_settings';
const INVOICE_KEY = 'reachpulse_billing_invoice';

const pad = (n) => String(n).padStart(2, '0');
const toDateInput = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const inr = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const count = (value) => Number(value || 0).toLocaleString('en-IN');
const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

function presetRange(id) {
  const today = new Date();
  if (id === 'last-month') {
    return { from: toDateInput(new Date(today.getFullYear(), today.getMonth() - 1, 1)), to: toDateInput(new Date(today.getFullYear(), today.getMonth(), 0)) };
  }
  if (id === '7d') return { from: toDateInput(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6)), to: toDateInput(today) };
  if (id === '30d') return { from: toDateInput(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29)), to: toDateInput(today) };
  return { from: toDateInput(new Date(today.getFullYear(), today.getMonth(), 1)), to: toDateInput(today) }; // this month
}

const PRESETS = [
  { id: 'month', label: 'This month' },
  { id: 'last-month', label: 'Last month' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' }
];

function loadJson(key, fallback) {
  try { return { ...fallback, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch { return fallback; }
}

function StatCard({ label, value, tone = 'text-gray-900', note }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-4 py-3">
      <p className="text-[11px] font-medium text-gray-500">{label}</p>
      <p className={`mt-1 text-xl font-bold ${tone}`}>{value}</p>
      {note && <p className="mt-0.5 text-[10px] text-gray-400">{note}</p>}
    </div>
  );
}

export default function Billing() {
  const [range, setRange] = useState(() => presetRange('month'));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [settings, setSettings] = useState(() => loadJson(RATES_KEY, DEFAULT_SETTINGS));
  const [invoice, setInvoice] = useState(() => loadJson(INVOICE_KEY, { billedBy: '', billTo: '', notes: '' }));

  useEffect(() => { try { localStorage.setItem(RATES_KEY, JSON.stringify(settings)); } catch { /* optional */ } }, [settings]);
  useEffect(() => { try { localStorage.setItem(INVOICE_KEY, JSON.stringify(invoice)); } catch { /* optional */ } }, [invoice]);

  const load = useCallback(async () => {
    if (!range.from || !range.to) return;
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/billing?from=${range.from}&to=${range.to}`);
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || `Request failed (${response.status})`);
      setData(body);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [range.from, range.to]);

  useEffect(() => { load(); }, [load]);

  const rateOf = (id) => Number(settings[id]) || 0;

  const lines = useMemo(() => {
    if (!data) return [];
    return CATEGORIES.map((category) => {
      const bucket = data.categories?.[category.id] || {};
      const delivered = bucket.delivered || 0;
      const free = category.id === 'service' ? bucket.freeIncluded || 0 : 0;
      const billable = delivered - free;
      return { ...category, delivered, free, billable, rate: rateOf(category.id), amount: round2(billable * rateOf(category.id)) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, settings]);

  const subtotal = round2(lines.reduce((sum, line) => sum + line.amount, 0));
  const gstPercent = Number(settings.gst) || 0;
  const gstAmount = round2((subtotal * gstPercent) / 100);
  const total = round2(subtotal + gstAmount);

  const totals = useMemo(() => {
    const all = Object.values(data?.categories || {});
    return {
      delivered: all.reduce((sum, bucket) => sum + (bucket.delivered || 0), 0),
      awaiting: all.reduce((sum, bucket) => sum + (bucket.awaiting || 0), 0),
      failed: all.reduce((sum, bucket) => sum + (bucket.failed || 0), 0)
    };
  }, [data]);

  const invoiceNumber = `RP-${range.from.replace(/-/g, '')}-${range.to.replace(/-/g, '')}`;
  const setRate = (id, value) => setSettings((previous) => ({ ...previous, [id]: value }));

  const templateRows = useMemo(() => (data?.templates || []).map((row) => {
    const rate = rateOf(row.category);
    return { ...row, amount: round2(row.delivered * (row.category === 'unknown' ? 0 : rate)) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [data, settings]);

  const downloadCsv = () => {
    const cell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Invoice', invoiceNumber], ['Period', `${range.from} to ${range.to}`], [],
      ['Category', 'Delivered', 'Free', 'Billable', 'Rate (INR)', 'Amount (INR)'],
      ...lines.map((line) => [line.label, line.delivered, line.free, line.billable, line.rate, line.amount.toFixed(2)]),
      [], ['Subtotal', '', '', '', '', subtotal.toFixed(2)], [`GST ${gstPercent}%`, '', '', '', '', gstAmount.toFixed(2)], ['Total', '', '', '', '', total.toFixed(2)], [],
      ['Template', 'Category', 'Delivered', 'Awaiting delivery', 'Failed', 'Amount (INR)'],
      ...templateRows.map((row) => [row.templateName, row.category, row.delivered, row.awaiting, row.failed, row.amount.toFixed(2)])
    ];
    const csv = rows.map((row) => row.map(cell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${invoiceNumber}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const inputClass = 'rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500';

  return (
    <div className="p-4 sm:p-6">
      {/* Only the invoice sheet is printed */}
      <style>{`@media print {
        body * { visibility: hidden !important; }
        #invoice-sheet, #invoice-sheet * { visibility: visible !important; }
        #invoice-sheet { position: absolute; left: 0; top: 0; width: 100%; border: 0 !important; box-shadow: none !important; }
      }`}</style>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold text-gray-900"><Receipt size={20} className="text-emerald-700" /> Billing &amp; Invoice</h1>
          <p className="mt-1 text-xs text-gray-500">Kitne messages gaye (category ke hisaab se) aur uska total bill.</p>
        </div>
        <button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {/* PERIOD */}
      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        {PRESETS.map((preset) => {
          const value = presetRange(preset.id);
          const active = value.from === range.from && value.to === range.to;
          return (
            <button key={preset.id} type="button" onClick={() => setRange(value)} className={`rounded-full px-3 py-1.5 font-semibold ${active ? 'bg-gray-800 text-white' : 'bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-gray-100'}`}>{preset.label}</button>
          );
        })}
        <span className="mx-1 text-gray-300">|</span>
        <input type="date" value={range.from} max={range.to} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} className={inputClass} />
        <span className="text-gray-400">to</span>
        <input type="date" value={range.to} min={range.from} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} className={inputClass} />
      </div>

      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}

      {(data?.warnings || []).map((warning) => (
        <p key={warning} className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800"><TriangleAlert size={14} className="mt-0.5 shrink-0" /> {warning}</p>
      ))}

      {/* SUMMARY */}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={`Estimated bill (incl. ${gstPercent}% GST)`} value={inr(total)} tone="text-emerald-700" />
        <StatCard label="Delivered messages" value={count(totals.delivered)} note="Meta bills on delivery" />
        <StatCard label="Awaiting delivery" value={count(totals.awaiting)} tone="text-blue-600" note="Not billed yet" />
        <StatCard label="Failed" value={count(totals.failed)} tone="text-red-600" note="Not billed" />
      </div>

      {/* CHARGES */}
      <section className="mt-5 rounded-xl border border-gray-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-gray-800">Charges by category</h2>
          <button type="button" onClick={() => setSettings(DEFAULT_SETTINGS)} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-500 hover:text-emerald-700"><RotateCcw size={12} /> Reset to Meta India rates</button>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-[11px] uppercase tracking-wide text-gray-400">
                <th className="py-2 pr-3 font-semibold">Category</th>
                <th className="py-2 pr-3 text-right font-semibold">Delivered</th>
                <th className="py-2 pr-3 text-right font-semibold">Free</th>
                <th className="py-2 pr-3 text-right font-semibold">Billable</th>
                <th className="py-2 pr-3 text-right font-semibold">Rate (₹/msg)</th>
                <th className="py-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {lines.map((line) => (
                <tr key={line.id}>
                  <td className="py-3 pr-3"><p className="font-semibold text-gray-800">{line.label}</p><p className="text-[11px] text-gray-400">{line.hint}</p></td>
                  <td className="py-3 pr-3 text-right tabular-nums">{count(line.delivered)}</td>
                  <td className="py-3 pr-3 text-right tabular-nums text-gray-400">{count(line.free)}</td>
                  <td className="py-3 pr-3 text-right font-semibold tabular-nums">{count(line.billable)}</td>
                  <td className="py-3 pr-3 text-right"><input type="number" min="0" step="0.0001" value={settings[line.id]} onChange={(e) => setRate(line.id, e.target.value)} className="w-24 rounded-md border border-gray-200 px-2 py-1 text-right text-xs outline-none focus:border-emerald-500" /></td>
                  <td className="py-3 text-right font-semibold tabular-nums">{inr(line.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-gray-200 text-xs">
              <tr><td colSpan={5} className="pt-3 text-right text-gray-500">Subtotal</td><td className="pt-3 text-right font-semibold tabular-nums">{inr(subtotal)}</td></tr>
              <tr>
                <td colSpan={5} className="py-2 text-right text-gray-500">GST <input type="number" min="0" step="0.5" value={settings.gst} onChange={(e) => setRate('gst', e.target.value)} className="mx-1 w-14 rounded-md border border-gray-200 px-2 py-1 text-right text-xs outline-none focus:border-emerald-500" />%</td>
                <td className="py-2 text-right font-semibold tabular-nums">{inr(gstAmount)}</td>
              </tr>
              <tr className="border-t border-gray-200"><td colSpan={5} className="pt-3 text-right text-sm font-bold text-gray-900">Total</td><td className="pt-3 text-right text-sm font-bold tabular-nums text-emerald-700">{inr(total)}</td></tr>
            </tfoot>
          </table>
        </div>

        <p className="mt-3 text-[11px] leading-4 text-gray-400">
          Ye ek estimate hai. Meta ka asli bill category, desh aur volume ke hisaab se alag ho sakta hai. Rates Meta ke published India rate card (Oct 2026) se liye gaye hain, upar badal sakte ho.
        </p>
      </section>

      {/* PER TEMPLATE */}
      {templateRows.length > 0 && (
        <section className="mt-5 rounded-xl border border-gray-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-gray-800">Template wise</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className="border-b border-gray-100 text-[11px] uppercase tracking-wide text-gray-400">
                  <th className="py-2 pr-3 font-semibold">Template</th>
                  <th className="py-2 pr-3 font-semibold">Category</th>
                  <th className="py-2 pr-3 text-right font-semibold">Delivered</th>
                  <th className="py-2 pr-3 text-right font-semibold">Awaiting</th>
                  <th className="py-2 pr-3 text-right font-semibold">Failed</th>
                  <th className="py-2 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {templateRows.map((row) => (
                  <tr key={row.templateName}>
                    <td className="py-2.5 pr-3 font-medium text-gray-800">{row.templateName}</td>
                    <td className="py-2.5 pr-3 capitalize text-gray-600">{row.category}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{count(row.delivered)}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-blue-600">{count(row.awaiting)}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-red-600">{count(row.failed)}</td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">{inr(row.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* INVOICE */}
      <section className="mt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-gray-800">Invoice</h2>
          <div className="flex gap-2">
            <button type="button" onClick={downloadCsv} className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"><Download size={14} /> CSV</button>
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"><Printer size={14} /> Print / Save as PDF</button>
          </div>
        </div>

        <div className="mb-3 grid gap-2 sm:grid-cols-2">
          <input value={invoice.billedBy} onChange={(e) => setInvoice((v) => ({ ...v, billedBy: e.target.value }))} placeholder="Billed by (your business name, GSTIN)" className={inputClass} />
          <input value={invoice.billTo} onChange={(e) => setInvoice((v) => ({ ...v, billTo: e.target.value }))} placeholder="Bill to (client name, GSTIN, address)" className={inputClass} />
        </div>

        <div id="invoice-sheet" className="rounded-xl border border-gray-200 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xl font-bold text-gray-900">INVOICE</p>
              <p className="mt-1 text-xs text-gray-500">WhatsApp messaging charges</p>
            </div>
            <div className="text-right text-xs text-gray-600">
              <p className="font-semibold text-gray-900">{invoiceNumber}</p>
              <p>Date: {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
              <p>Period: {range.from} to {range.to}</p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 text-xs sm:grid-cols-2">
            <div><p className="text-[11px] font-semibold uppercase text-gray-400">Billed by</p><p className="mt-1 whitespace-pre-wrap text-gray-800">{invoice.billedBy || '—'}</p></div>
            <div><p className="text-[11px] font-semibold uppercase text-gray-400">Bill to</p><p className="mt-1 whitespace-pre-wrap text-gray-800">{invoice.billTo || '—'}</p></div>
          </div>

          <table className="mt-6 w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-300 text-[11px] uppercase text-gray-500">
                <th className="py-2 pr-3 font-semibold">Description</th>
                <th className="py-2 pr-3 text-right font-semibold">Qty</th>
                <th className="py-2 pr-3 text-right font-semibold">Rate</th>
                <th className="py-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {lines.map((line) => (
                <tr key={line.id}>
                  <td className="py-2.5 pr-3">{line.label} messages{line.free > 0 ? <span className="text-gray-400"> ({count(line.free)} free included)</span> : null}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{count(line.billable)}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{inr(line.rate).replace(/\.00$/, '') === inr(line.rate) ? inr(line.rate) : `₹${line.rate}`}</td>
                  <td className="py-2.5 text-right tabular-nums">{inr(line.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="ml-auto mt-4 w-full max-w-xs space-y-1.5 text-xs">
            <div className="flex justify-between text-gray-600"><span>Subtotal</span><span className="tabular-nums">{inr(subtotal)}</span></div>
            <div className="flex justify-between text-gray-600"><span>GST ({gstPercent}%)</span><span className="tabular-nums">{inr(gstAmount)}</span></div>
            <div className="flex justify-between border-t border-gray-300 pt-2 text-sm font-bold text-gray-900"><span>Total</span><span className="tabular-nums">{inr(total)}</span></div>
          </div>

          <textarea value={invoice.notes} onChange={(e) => setInvoice((v) => ({ ...v, notes: e.target.value }))} placeholder="Notes (payment details, terms...)" rows={2} className="mt-6 w-full resize-none rounded-lg border border-dashed border-gray-200 px-3 py-2 text-xs text-gray-700 outline-none focus:border-emerald-500 print:border-0" />
          <p className="mt-3 text-[10px] text-gray-400">Counts are delivered messages only. Failed and not-yet-delivered messages are not charged.</p>
        </div>
      </section>
    </div>
  );
}