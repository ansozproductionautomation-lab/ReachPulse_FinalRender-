import { CornerUpLeft, ExternalLink, FileText, Phone } from 'lucide-react';
import { mediaUrl } from '../lib/whatsappApi';

// The real content of a template message (header, body, footer, buttons) inside a chat bubble.
export default function TemplateMessageBody({ content }) {
  const { header, body, footer, buttons = [] } = content;
  const src = header?.link || (header?.mediaId ? mediaUrl(header.mediaId) : '');

  return (
    <div className="min-w-0">
      {header?.format === 'TEXT' && header.text && (
        <p className="mb-1 break-words text-sm font-bold text-slate-900">{header.text}</p>
      )}

      {header && header.format !== 'TEXT' && (
        <div className="mb-2 overflow-hidden rounded-lg bg-slate-100">
          {header.format === 'IMAGE' && src ? (
            <img src={src} alt="" className="max-h-56 w-full object-cover" />
          ) : header.format === 'VIDEO' && src ? (
            <video src={src} controls preload="metadata" className="max-h-56 w-full bg-black" />
          ) : (
            <div className="flex items-center gap-2 px-3 py-4 text-xs text-slate-500">
              <FileText size={16} /> {header.format.charAt(0) + header.format.slice(1).toLowerCase()} header
            </div>
          )}
        </div>
      )}

      {body && <p className="whitespace-pre-wrap break-words text-sm">{body}</p>}
      {footer && <p className="mt-1 break-words text-[11px] text-slate-400">{footer}</p>}

      {buttons.length > 0 && (
        <div className="-mx-3 mt-2 border-t border-emerald-200/70">
          {buttons.map((button, index) => {
            const Icon = button.type === 'URL' ? ExternalLink : button.type === 'PHONE_NUMBER' ? Phone : CornerUpLeft;
            return (
              <div key={index} className="flex items-center justify-center gap-1.5 border-b border-emerald-200/70 py-2 text-xs font-semibold text-emerald-700 last:border-b-0">
                <Icon size={13} /> {button.text}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}