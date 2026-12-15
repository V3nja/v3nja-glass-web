import { normalizeText } from './otp';

/** Escape a string for safe use inside a RegExp. */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Build a matcher for a numeric code that tolerates the same digit grouping
 * variations the detector accepts (spaces, non-breaking spaces, hyphens).
 */
export function codePattern(code: string): RegExp {
  if (/^\d+$/.test(code)) {
    const parts = code.split('').map(escapeRegExp);
    return new RegExp(`(?<!\\d)${parts.join('[\\s\\u00a0-]?')}(?!\\d)`, 'g');
  }
  return new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(code)}(?![A-Za-z0-9])`, 'gi');
}

/** Split plain text into segments around code matches (for React rendering). */
export function splitByCodes(text: string, codes: string[]): Array<{ text: string; match: boolean }> {
  const normalized = normalizeText(text);
  if (!normalized || codes.length === 0) return [{ text: normalized, match: false }];
  const combined = new RegExp(
    codes
      .filter(Boolean)
      .map((c) => codePattern(c).source)
      .join('|'),
    'g',
  );
  const segments: Array<{ text: string; match: boolean }> = [];
  let last = 0;
  let m: RegExpExecArray | null;
  combined.lastIndex = 0;
  while ((m = combined.exec(normalized))) {
    if (m.index > last) segments.push({ text: normalized.slice(last, m.index), match: false });
    segments.push({ text: m[0], match: true });
    last = m.index + m[0].length;
    if (m[0].length === 0) combined.lastIndex += 1; // safety against zero-width loops
  }
  if (last < normalized.length) segments.push({ text: normalized.slice(last), match: false });
  return segments.length > 0 ? segments : [{ text: normalized, match: false }];
}

/**
 * Highlight detected codes inside sanitized email HTML by wrapping matches in
 * `<mark class="otp-mark">`. Works on the inert string level (no live DOM
 * mutation of the page) and skips anchors, script/style and attributes.
 */
export function highlightCodesInHtml(html: string, codes: string[]): string {
  if (!html || codes.length === 0 || typeof DOMParser === 'undefined') return html;
  try {
    const doc = new DOMParser().parseFromString(`<div id="__hl">${html}</div>`, 'text/html');
    const root = doc.getElementById('__hl');
    if (!root) return html;
    const combined = new RegExp(
      codes
        .filter(Boolean)
        .map((c) => codePattern(c).source)
        .join('|'),
      'gi',
    );
    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        const tag = parent.tagName.toLowerCase();
        if (tag === 'a' || tag === 'script' || tag === 'style' || tag === 'mark' || tag === 'code') {
          return NodeFilter.FILTER_REJECT;
        }
        return node.nodeValue && node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      },
    });
    const targets: Text[] = [];
    let current: Node | null = walker.nextNode();
    while (current) {
      targets.push(current as Text);
      current = walker.nextNode();
    }
    for (const node of targets) {
      const value = node.nodeValue ?? '';
      combined.lastIndex = 0;
      if (!combined.test(value)) continue;
      combined.lastIndex = 0;
      const frag = doc.createDocumentFragment();
      let last = 0;
      let m: RegExpExecArray | null;
      while ((m = combined.exec(value))) {
        if (m.index > last) frag.appendChild(doc.createTextNode(value.slice(last, m.index)));
        const mark = doc.createElement('mark');
        mark.className = 'otp-mark';
        mark.textContent = m[0].trim();
        frag.appendChild(mark);
        last = m.index + m[0].length;
        if (m[0].length === 0) combined.lastIndex += 1;
      }
      if (last < value.length) frag.appendChild(doc.createTextNode(value.slice(last)));
      node.parentNode?.replaceChild(frag, node);
    }
    return root.innerHTML;
  } catch {
    return html;
  }
}
