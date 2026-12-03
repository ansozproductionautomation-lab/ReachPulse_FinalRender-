// One place that decides the colour of a template message:
//   green = sent / delivered / read   (template went through)
//   red   = failed                    (template did not go)
//   blue  = pending / anything else   (waiting to be sent)

export const STATUS_LABEL = {
  read: 'Read',
  delivered: 'Delivered',
  sent: 'Sent',
  failed: 'Failed',
  pending: 'Pending'
};

export function logColor(status) {
  const value = String(status || '').toLowerCase();
  if (value === 'failed') return 'red';
  if (['sent', 'delivered', 'read'].includes(value)) return 'green';
  return 'blue';
}

export const LOG_STYLES = {
  green: {
    pill: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
    text: 'text-emerald-700'
  },
  red: {
    pill: 'border-red-200 bg-red-50 text-red-700',
    dot: 'bg-red-500',
    text: 'text-red-600'
  },
  blue: {
    pill: 'border-blue-200 bg-blue-50 text-blue-700',
    dot: 'bg-blue-500',
    text: 'text-blue-600'
  }
};

export function statusLabel(status) {
  const value = String(status || '').toLowerCase();
  return STATUS_LABEL[value] || (value ? value.charAt(0).toUpperCase() + value.slice(1) : 'Pending');
}

export function formatLogTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}