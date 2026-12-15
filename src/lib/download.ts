/** Save a text file (e.g. a .eml export) through a temporary blob link. */
export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  try {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  } catch {
    /* ignore */
  }
}

/** Very small .eml builder (text body only) for the "Download .eml" action. */
export function buildEml(input: {
  from: string;
  to: string;
  subject: string;
  date?: string;
  body: string;
}): string {
  const headers = [
    `From: ${input.from || 'unknown@unknown'}`,
    `To: ${input.to || 'me@bilionmail'}`,
    `Subject: ${input.subject || '(no subject)'}`,
    `Date: ${input.date ? new Date(input.date).toUTCString() : new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
  ];
  return `${headers.join('\r\n')}\r\n\r\n${input.body ?? ''}`;
}

export function safeFilename(value: string): string {
  const cleaned = (value || 'message')
    .replace(/[^a-z0-9._-]+/gi, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 60);
  return cleaned || 'message';
}
