import { LOG_STYLES, formatLogTime, logColor, statusLabel } from '../lib/templateLogStatus';

// Small coloured status pill: green = sent, red = failed, blue = pending
export function TemplateStatusPill({ status }) {
  const color = logColor(status);
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${LOG_STYLES[color].pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${LOG_STYLES[color].dot}`} />
      {statusLabel(status)}
    </span>
  );
}

// Which template went to this customer, when, and what happened to it.
export default function TemplateLogPanel({ entries }) {
  const counts = { green: 0, red: 0, blue: 0 };
  entries.forEach((entry) => { counts[logColor(entry.status)] += 1; });

  return (
    <div className="border-b border-slate-200 bg-white">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-3 text-[11px] font-semibold">
        <span className="text-slate-700">Template log</span>
        <span className={`rounded-full border px-2 py-0.5 ${LOG_STYLES.green.pill}`}>{counts.green} sent</span>
        <span className={`rounded-full border px-2 py-0.5 ${LOG_STYLES.red.pill}`}>{counts.red} failed</span>
        <span className={`rounded-full border px-2 py-0.5 ${LOG_STYLES.blue.pill}`}>{counts.blue} pending</span>
      </div>

      {entries.length === 0 ? (
        <p className="px-4 py-4 text-xs text-slate-400">Is customer ko abhi tak koi template nahi bheja gaya.</p>
      ) : (
        <ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto px-4 py-2">
          {entries.map((entry) => {
            const color = logColor(entry.status);
            const isPending = color === 'blue';
            return (
              <li key={entry.id} className="flex items-start gap-3 py-2">
                <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${LOG_STYLES[color].dot}`} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-800">{entry.templateName}</p>
                  <p className="truncate text-[11px] text-slate-500">
                    {isPending ? 'Send hoga: ' : ''}{formatLogTime(entry.at)}
                    {entry.campaignName ? ` · ${entry.campaignName}` : ''}
                  </p>
                  {entry.error && (
                    <p className={`mt-0.5 break-words text-[11px] ${LOG_STYLES[color].text}`}>{entry.error}</p>
                  )}
                </div>
                <TemplateStatusPill status={entry.status} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}