import QRCode from 'qrcode';
import JsBarcode from 'jsbarcode';
import type { Registration } from '../types';
import { formatDate, statusLabel } from './format';

/**
 * Generates a high-resolution PNG card containing:
 * - Official header & status badge
 * - High-contrast scannable QR code
 * - Code 128 barcode directly underneath the QR code
 * - Plate Number, Driver ID Code, Owner Name, Vehicle Make/Model, Expiry
 */
export async function downloadIdentificationCardPng(reg: Registration) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1360;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // White card base
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer border
  ctx.strokeStyle = '#0B4F3A';
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  // Header band
  ctx.fillStyle = '#0B4F3A';
  ctx.fillRect(24, 24, canvas.width - 48, 170);

  // Brass accent line
  ctx.fillStyle = '#B47B1E';
  ctx.fillRect(24, 194, canvas.width - 48, 10);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 38px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VREG ID — DIGITAL VEHICLE IDENTIFICATION', canvas.width / 2, 100);
  ctx.fillStyle = '#D1FAE5';
  ctx.font = '600 24px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('FEDERAL VEHICLE REGISTRATION & DRIVER IDENTITY REGISTRY', canvas.width / 2, 148);

  // Plate & Driver ID highlight strip
  ctx.fillStyle = '#F5F7F5';
  ctx.fillRect(72, 236, canvas.width - 144, 128);
  ctx.strokeStyle = '#DFE5E0';
  ctx.lineWidth = 2;
  ctx.strokeRect(72, 236, canvas.width - 144, 128);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#4B5B54';
  ctx.font = '600 18px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('PLATE NUMBER', 112, 276);
  ctx.fillStyle = '#0B4F3A';
  ctx.font = 'bold 46px "IBM Plex Mono", monospace';
  ctx.fillText(reg.plate_number.toUpperCase(), 112, 332);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#4B5B54';
  ctx.font = '600 18px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('DRIVER ID CODE', canvas.width - 112, 276);
  ctx.fillStyle = '#111D18';
  ctx.font = 'bold 36px "IBM Plex Mono", monospace';
  ctx.fillText(reg.driver_code, canvas.width - 112, 328);

  // QR Code
  const qrText = reg.qr_payload || `${window.location.origin}/verify?q=${encodeURIComponent(reg.driver_code)}`;
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, qrText, {
    width: 460,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: { dark: '#0B241C', light: '#FFFFFF' },
  });

  const qrX = (canvas.width - 460) / 2;
  ctx.drawImage(qrCanvas, qrX, 404);

  // Code 128 Barcode directly underneath QR code
  const bcCanvas = document.createElement('canvas');
  JsBarcode(bcCanvas, reg.driver_code, {
    format: 'CODE128',
    lineColor: '#111D18',
    background: '#FFFFFF',
    width: 3.4,
    height: 110,
    displayValue: true,
    font: 'IBM Plex Mono',
    fontSize: 24,
    fontOptions: 'bold',
    margin: 10,
  });
  const bcX = (canvas.width - bcCanvas.width) / 2;
  ctx.drawImage(bcCanvas, bcX, 880);

  // Divider
  ctx.strokeStyle = '#DFE5E0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(72, 1052);
  ctx.lineTo(canvas.width - 72, 1052);
  ctx.stroke();

  // Details grid
  ctx.textAlign = 'left';
  const rows: [string, string, string, string][] = [
    ['DRIVER / OWNER NAME', reg.full_name, 'VEHICLE', `${reg.year_of_manufacture} ${reg.vehicle_make} ${reg.vehicle_model}`],
    ['STATUS', statusLabel(reg.status).toUpperCase(), 'COLOUR / TYPE', `${reg.vehicle_colour} · ${reg.vehicle_type}`],
    ['REGISTRATION REF', reg.reg_ref, 'VALID UNTIL', formatDate(reg.expires_at)],
  ];

  let y = 1102;
  for (const [l1, v1, l2, v2] of rows) {
    ctx.fillStyle = '#62736B';
    ctx.font = '600 16px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(l1, 90, y);
    ctx.fillText(l2, 570, y);
    ctx.fillStyle = '#111D18';
    ctx.font = 'bold 24px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(v1.slice(0, 28), 90, y + 32);
    ctx.fillText(v2.slice(0, 30), 570, y + 32);
    y += 76;
  }

  // Trigger download
  const link = document.createElement('a');
  link.download = `VREG-ID-${reg.plate_number.replace(/[^A-Z0-9-]/gi, '')}-${reg.driver_code}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function downloadQrOnlyPng(reg: Registration) {
  const qrText = reg.qr_payload || `${window.location.origin}/verify?q=${encodeURIComponent(reg.driver_code)}`;
  const dataUrl = await QRCode.toDataURL(qrText, {
    width: 720,
    margin: 3,
    errorCorrectionLevel: 'H',
    color: { dark: '#0B241C', light: '#FFFFFF' },
  });
  const link = document.createElement('a');
  link.download = `QR-${reg.plate_number.replace(/[^A-Z0-9-]/gi, '')}-${reg.driver_code}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
