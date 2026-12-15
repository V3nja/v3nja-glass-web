import DOMPurify from 'dompurify';
import { isVerificationLink } from './otp';

/**
 * Email HTML is hostile input. We sanitize with DOMPurify (no scripts, no
 * event handlers, no forms) and additionally force every remaining link to
 * open in a new tab with `rel="noopener noreferrer nofollow"`.
 */
export function sanitizeEmailHtml(html: string): string {
  if (!html) return '';
  const clean = DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: [
      'script',
      'style',
      'iframe',
      'object',
      'embed',
      'form',
      'input',
      'button',
      'textarea',
      'select',
      'option',
      'meta',
      'link',
      'base',
      'title',
      'svg',
      'math',
      'template',
      'video',
      'audio',
      'source',
    ],
    FORBID_ATTR: [
      'style',
      'srcset',
      'formaction',
      'ping',
      'background',
      'poster',
      'autofocus',
      'contenteditable',
      'onerror',
      'onload',
      'onclick',
    ],
    ALLOW_UNKNOWN_PROTOCOLS: false,
    RETURN_TRUSTED_TYPE: false,
  });

  // Parse into an inert document (DOMParser does not execute or fetch).
  try {
    const doc = new DOMParser().parseFromString(`<div id="root">${clean}</div>`, 'text/html');
    const root = doc.getElementById('root');
    if (!root) return clean;

    root.querySelectorAll('a').forEach((a) => {
      const href = a.getAttribute('href') ?? '';
      const ok = /^https?:\/\//i.test(href) || /^mailto:/i.test(href) || /^tel:/i.test(href);
      if (!ok) {
        a.removeAttribute('href');
        return;
      }
      const verification = isVerificationLink(href);
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer nofollow');
      a.setAttribute('referrerpolicy', 'no-referrer');
      if (verification) a.setAttribute('data-verify-link', 'true');
    });

    root.querySelectorAll('img').forEach((img) => {
      const src = img.getAttribute('src') ?? '';
      if (src && !/^https?:\/\//i.test(src) && !/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(src)) {
        img.removeAttribute('src');
      }
      img.setAttribute('loading', 'lazy');
      img.setAttribute('referrerpolicy', 'no-referrer');
      img.setAttribute('decoding', 'async');
      if (!img.getAttribute('alt')) img.setAttribute('alt', '');
    });

    // Remove any remaining event-handler attributes (belt & braces).
    root.querySelectorAll('*').forEach((el) => {
      for (const attr of [...el.attributes]) {
        const name = attr.name.toLowerCase();
        if (name.startsWith('on') || name === 'srcdoc') el.removeAttribute(attr.name);
      }
    });

    return root.innerHTML;
  } catch {
    return clean;
  }
}
