import { useEffect, useRef } from 'react';
import QRCode from 'qrcode';

interface QrCodeDisplayProps {
  value: string;
  size?: number;
  className?: string;
}

export function QrCodeDisplay({ value, size = 210, className = '' }: QrCodeDisplayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasRef.current || !value) return;
    QRCode.toCanvas(
      canvasRef.current,
      value,
      {
        width: size,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: {
          dark: '#0B241C',
          light: '#FFFFFF',
        },
      },
      (err) => {
        if (err) console.error('QR generation failed:', err);
      }
    );
  }, [value, size]);

  return (
    <div className={`inline-flex items-center justify-center rounded-xl bg-white p-2 border border-[#dfe5e0] ${className}`}>
      <canvas ref={canvasRef} width={size} height={size} aria-label={`QR Code for ${value}`} />
    </div>
  );
}
