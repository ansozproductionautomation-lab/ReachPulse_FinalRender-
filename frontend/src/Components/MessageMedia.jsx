import { useState } from 'react';
import { FileText, Download, ImageOff, X } from 'lucide-react';
import { mediaUrl } from '../lib/whatsappApi';

// Shows the attachment of one chat message (photo, video, audio, document, sticker).
// Caption / text is rendered by the Inbox bubble, not here.
export default function MessageMedia({ message }) {
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);

  const { type, mediaId, fileName = '', mimeType = '' } = message;
  const src = mediaUrl(mediaId);

  if (failed) {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-500">
        <ImageOff size={16} /> Media is no longer available (WhatsApp keeps media for about 30 days).
      </div>
    );
  }

  if (type === 'image' || type === 'sticker') {
    return (
      <>
        <button type="button" onClick={() => setOpen(true)} className="block">
          <img
            src={src}
            alt={fileName || type}
            loading="lazy"
            onError={() => setFailed(true)}
            className={type === 'sticker' ? 'h-32 w-32 object-contain' : 'max-h-72 w-full rounded-lg object-cover'}
          />
        </button>
        {open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setOpen(false)}>
            <button type="button" className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20" onClick={() => setOpen(false)}><X size={20} /></button>
            <img src={src} alt={fileName || type} className="max-h-full max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
          </div>
        )}
      </>
    );
  }

  if (type === 'video') {
    return <video src={src} controls preload="metadata" onError={() => setFailed(true)} className="max-h-72 w-full rounded-lg bg-black" />;
  }

  if (type === 'audio') {
    return <audio src={src} controls preload="none" onError={() => setFailed(true)} className="w-60 max-w-full" />;
  }

  // document
  const ext = (fileName.split('.').pop() || mimeType.split('/').pop() || 'file').slice(0, 5).toUpperCase();
  return (
    <a
      href={mediaUrl(mediaId, { download: true, name: fileName })}
      className="flex items-center gap-3 rounded-lg bg-white/70 px-3 py-2 hover:bg-white"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700"><FileText size={20} /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-slate-800">{fileName || 'Document'}</span>
        <span className="block text-[10px] text-slate-500">{ext}</span>
      </span>
      <Download size={16} className="shrink-0 text-slate-500" />
    </a>
  );
}