import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

interface BarcodeDisplayProps {
  value: string;
  width?: number;
  height?: number;
  className?: string;
}

export function BarcodeDisplay({ value, width = 2, height = 56, className = '' }: BarcodeDisplayProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!svgRef.current || !value) return;
    try {
      JsBarcode(svgRef.current, value, {
        format: 'CODE128',
        lineColor: '#111D18',
        background: '#FFFFFF',
        width,
        height,
        displayValue: true,
        font: 'IBM Plex Mono',
        fontSize: 13,
        fontOptions: 'bold',
        margin: 6,
        textMargin: 4,
      });
    } catch (err) {
      console.error('Barcode generation failed:', err);
    }
  }, [value, width, height]);

  return (
    <div className={`inline-flex items-center justify-center bg-white rounded-lg px-2 py-1 border border-[#dfe5e0] ${className}`}>
      <svg ref={svgRef} aria-label={`Code 128 barcode for ${value}`} />
    </div>
  );
}
