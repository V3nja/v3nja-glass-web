import { QRCodeSVG } from 'qrcode.react';
import { ArrowUpRight, Download, QrCode, Smartphone, X } from 'lucide-react';
import { downloadTextFile, safeFilename } from '../lib/download';

interface QRPanelProps {
  address: string;
  open: boolean;
  onClose: () => void;
}

/** Share-the-inbox QR code (encodes a mailto: so a phone can write to it). */
export function QRPanel({ address, open, onClose }: QRPanelProps) {
  if (!open) return null;
  const mailto = `mailto:${address}`;

  const downloadSvg = () => {
    const svg = document.getElementById('bilionmail-qr');
    if (!svg) return;
    const source = new XMLSerializer().serializeToString(svg);
    downloadTextFile(
      `${safeFilename(address)}-qr.svg`,
      `<?xml version="1.0" encoding="UTF-8"?>\n${source}`,
      'image/svg+xml;charset=utf-8',
    );
  };

  return (
    <div className="qr-panel glass" role="dialog" aria-label="Inbox QR code">
      <div className="qr-head">
        <span className="qr-title">
          <QrCode size={16} /> Scan to send
        </span>
        <button type="button" className="icon-btn icon-btn-sm" aria-label="Close QR" onClick={onClose}>
          <X size={16} />
        </button>
      </div>
      <div className="qr-code-wrap">
        <QRCodeSVG
          id="bilionmail-qr"
          value={mailto}
          size={188}
          level="M"
          marginSize={2}
          bgColor="#ffffff"
          fgColor="#140B33"
          title={`Email ${address}`}
        />
      </div>
      <p className="qr-address mono">{address}</p>
      <div className="qr-actions">
        <button type="button" className="btn btn-ghost btn-xs" onClick={downloadSvg}>
          <Download size={14} /> SVG
        </button>
        <a className="btn btn-ghost btn-xs" href={mailto}>
          <Smartphone size={14} /> Mail app <ArrowUpRight size={13} />
        </a>
      </div>
    </div>
  );
}
