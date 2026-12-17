// Generates a downloadable A4 Hebrew RTL evidentiary PDF report locally in the browser.
// Zero network requests and zero external dependencies.

import { makeCanvas } from './image.js';
import { DEFAULT_SENSITIVITY, headlineFor, paintEdits } from './compare.js';

const PAGE_W = 1240; // A4 width at ~150 DPI
const PAGE_H = 1754; // A4 height at ~150 DPI

// Draws a rounded rectangle path
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// Wraps Hebrew RTL text cleanly within maxWidth and returns the next Y position
function drawWrappedRTL(ctx, text, rightX, startY, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let y = startY;

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, rightX, y);
      line = word;
      y += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, rightX, y);
    y += lineHeight;
  }
  return y;
}

// Renders the complete A4 evidentiary report onto an offscreen canvas
function renderReportCanvas(L, edits, sensitivity = DEFAULT_SENSITIVITY) {
  const canvas = makeCanvas(PAGE_W, PAGE_H);
  const ctx = canvas.getContext('2d');

  const pad = 64;
  const contentW = PAGE_W - pad * 2;
  const rightX = PAGE_W - pad;

  // White page background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // 1. Top Header Banner
  ctx.fillStyle = '#5b2be0';
  roundRect(ctx, pad, 48, contentW, 132, 20);
  ctx.fill();

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px Heebo, sans-serif';
  ctx.fillText('HerProof · דוח תיעוד והשוואת תמונה', rightX - 32, 102);

  const now = new Date();
  const dateStr = now.toLocaleDateString('he-IL');
  const timeStr = now.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
  const reportId = `HP-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;

  ctx.font = '400 20px Heebo, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.fillText(`הופק בתאריך ${dateStr} בשעה ${timeStr}  |  מזהה דוח: ${reportId}`, rightX - 32, 146);

  // 2. Main Verdict Card
  const head = headlineFor(edits.samePercent);
  const mostlyIntact = edits.samePercent >= 60;

  ctx.fillStyle = '#f6f3ff';
  roundRect(ctx, pad, 204, contentW, 144, 18);
  ctx.fill();
  ctx.strokeStyle = '#dcd2fa';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#1b1530';
  ctx.font = '800 36px Heebo, sans-serif';
  ctx.fillText(`ממצא עיקרי: ${head.value}% ${head.label}`, rightX - 28, 262);

  ctx.fillStyle = '#4a4358';
  ctx.font = '400 21px Heebo, sans-serif';
  const verdictSub = mostlyIntact
    ? 'התמונה שהופצה מבוססת על צילום מקורי של הנפגעת, כאשר אזורים ממוקדים בה נערכו או הוחלפו.'
    : 'התמונה שהופצה מבוססת על צילום מקורי של הנפגעת, כאשר חלק נרחב מהתמונה (כגון הרקע) נערך.';
  ctx.fillText(verdictSub, rightX - 28, 306);

  // 3. Side-by-Side Visual Proof Section
  const imgSectionY = 376;
  ctx.fillStyle = '#1b1530';
  ctx.font = '700 24px Heebo, sans-serif';
  ctx.fillText('השוואה חזותית: התמונה שהופצה מול המקור', rightX, imgSectionY);

  const boxTop = imgSectionY + 22;
  const boxH = 560;
  const gap = 28;
  const colW = (contentW - gap) / 2;

  // Build masked suspect canvas (left column)
  const maskedCanvas = makeCanvas(L.W, L.H);
  const mCtx = maskedCanvas.getContext('2d');
  mCtx.drawImage(L.cB, 0, 0);
  paintEdits(mCtx, L, edits.mask, true);

  // Fit both images inside their frames while preserving aspect ratio
  const innerPad = 16;
  const maxImgW = colW - innerPad * 2;
  const maxImgH = boxH - 76;
  const scale = Math.min(maxImgW / L.W, maxImgH / L.H);
  const drawW = Math.round(L.W * scale);
  const drawH = Math.round(L.H * scale);

  // Left card: Circulated image with masked edits
  const leftCardX = pad;
  ctx.fillStyle = '#fafafa';
  roundRect(ctx, leftCardX, boxTop, colW, boxH, 16);
  ctx.fill();
  ctx.strokeStyle = '#e5e0ee';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.drawImage(
    maskedCanvas,
    leftCardX + (colW - drawW) / 2,
    boxTop + 56 + (maxImgH - drawH) / 2,
    drawW,
    drawH
  );
  ctx.fillStyle = '#b91c52';
  ctx.font = '700 20px Heebo, sans-serif';
  ctx.fillText('התמונה שהופצה (אזורים שנערכו מכוסים)', leftCardX + colW - 20, boxTop + 36);

  // Right card: Original image
  const rightCardX = pad + colW + gap;
  ctx.fillStyle = '#fafafa';
  roundRect(ctx, rightCardX, boxTop, colW, boxH, 16);
  ctx.fill();
  ctx.strokeStyle = '#e5e0ee';
  ctx.stroke();

  ctx.drawImage(
    L.cA,
    rightCardX + (colW - drawW) / 2,
    boxTop + 56 + (maxImgH - drawH) / 2,
    drawW,
    drawH
  );
  ctx.fillStyle = '#1b1530';
  ctx.font = '700 20px Heebo, sans-serif';
  ctx.fillText('התמונה המקורית', rightCardX + colW - 20, boxTop + 36);

  // Legend below image cards
  const legendY = boxTop + boxH + 34;
  ctx.fillStyle = '#5d566b';
  ctx.font = '400 19px Heebo, sans-serif';
  ctx.fillText('מקרא: האזורים המסומנים ומכוסים באדום-ורוד בתמונה השמאלית הם האזורים שזוהו כערוכים ביחס למקור.', rightX, legendY);

  // 4. Technical Analysis Metadata Box
  const techTop = legendY + 34;
  ctx.fillStyle = '#f9fafb';
  roundRect(ctx, pad, techTop, contentW, 210, 16);
  ctx.fill();
  ctx.strokeStyle = '#e5e7eb';
  ctx.stroke();

  ctx.fillStyle = '#1b1530';
  ctx.font = '700 23px Heebo, sans-serif';
  ctx.fillText('פרטי הבדיקה הטכנית (לשימוש גורמי אכיפה וסיוע)', rightX - 24, techTop + 42);

  ctx.fillStyle = '#374151';
  ctx.font = '400 20px Heebo, sans-serif';
  const alignDesc =
    L.match.method === 'opencv'
      ? `יישור גיאומטרי מבוסס נקודות עוגן (OpenCV ORB + RANSAC): זוהו ${L.match.inliers} נקודות התאמה מאומתות.`
      : 'יישור קנה-מידה והזזה דו-שלבי (Fallback Alignment).';
  const covPct = Math.round((L.coverage || 0) * 100);
  const editedPct = Math.round(edits.changedPercent);

  ctx.fillText(`• ${alignDesc}`, rightX - 24, techTop + 82);
  ctx.fillText(`• מדד השוואה: SSIM (דמיון מבני, בהירות וניגודיות) בבלוקים של 8×8 פיקסלים.`, rightX - 24, techTop + 118);
  ctx.fillText(`• שטח חפיפה שנבדק: ${covPct}% מהתמונה  |  אחוז שינוי מזוהה: ${editedPct}%  |  רמת רגישות: ${sensitivity}`, rightX - 24, techTop + 154);
  ctx.fillText('• מסמך זה אינו חוות דעת משפטית רשמית, אלא תיעוד טכני ראשוני להצגת הפער בין המקור לתמונה שהופצה.', rightX - 24, techTop + 188);

  // 5. Actionable Guidance & Official Support Resources Box
  const helpTop = techTop + 236;
  ctx.fillStyle = '#fff8fa';
  roundRect(ctx, pad, helpTop, contentW, 290, 16);
  ctx.fill();
  ctx.strokeStyle = '#f5d0de';
  ctx.stroke();

  ctx.fillStyle = '#881337';
  ctx.font = '700 23px Heebo, sans-serif';
  ctx.fillText('הנחיות לשמירת ראיות וגורמי סיוע רשמיים', rightX - 24, helpTop + 42);

  ctx.fillStyle = '#3f2e36';
  ctx.font = '400 19.5px Heebo, sans-serif';
  let y = helpTop + 80;
  y = drawWrappedRTL(ctx, '1. שמירת תיעוד: יש לשמור צילומי מסך של ההודעה, הקבוצה, שם המשתמש או מספר הטלפון של המפיץ, כולל תאריך ושעה. אין למחוק את השיחה ואין להגיב למפיץ.', rightX - 24, y, contentW - 48, 30);
  y += 6;
  y = drawWrappedRTL(ctx, '2. מוקד 105 (המטה הלאומי להגנה על ילדים ברשת – עד גיל 18): זמין 24/7 בטלפון 105 לטיפול משטרתי ולהסרת תכנים מהרשת.', rightX - 24, y, contentW - 48, 30);
  y += 6;
  y = drawWrappedRTL(ctx, '3. סיוע לבגירות/ים (18+): קו הסיוע לנפגעות ולנפגעי תקיפה מינית בטלפון 1202, מוקד משטרת ישראל 100, והסרת תמונות דרך StopNCII.org.', rightX - 24, y, contentW - 48, 30);

  // 6. Privacy Footer
  ctx.fillStyle = '#6b7280';
  ctx.font = '400 17px Heebo, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    'פרטיות מלאה: דוח זה הופק מקומית על המכשיר שלך בלבד. התמונות לא הועלו ולא נשמרו באף שרת חיצוני.',
    PAGE_W / 2,
    PAGE_H - 36
  );

  return canvas;
}

// Wraps an HTMLCanvasElement as a spec-compliant single-page A4 PDF 1.4 Blob
function canvasToPdfBlob(canvas) {
  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  const base64 = dataUrl.split(',')[1];
  const binStr = atob(base64);
  const jpgBytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    jpgBytes[i] = binStr.charCodeAt(i);
  }

  const enc = new TextEncoder();
  const pdfW = '595.28'; // A4 width in PDF points
  const pdfH = '841.89'; // A4 height in PDF points

  const header = new Uint8Array([
    0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a,
    0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a,
  ]);

  const obj1 = enc.encode('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  const obj2 = enc.encode('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  const obj3 = enc.encode(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /XObject << /Im0 4 0 R >> >> /MediaBox [0 0 ${pdfW} ${pdfH}] /Contents 5 0 R >>\nendobj\n`
  );
  const obj4Head = enc.encode(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpgBytes.length} >>\nstream\n`
  );
  const obj4Tail = enc.encode('\nendstream\nendobj\n');

  const contentStream = enc.encode(`q\n${pdfW} 0 0 ${pdfH} 0 0 cm\n/Im0 Do\nQ\n`);
  const obj5Head = enc.encode(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n`);
  const obj5Tail = enc.encode('\nendstream\nendobj\n');

  const chunks = [];
  const offsets = [0];
  let byteLen = 0;

  const push = (arr) => {
    chunks.push(arr);
    byteLen += arr.length;
  };

  push(header);

  offsets.push(byteLen);
  push(obj1);

  offsets.push(byteLen);
  push(obj2);

  offsets.push(byteLen);
  push(obj3);

  offsets.push(byteLen);
  push(obj4Head);
  push(jpgBytes);
  push(obj4Tail);

  offsets.push(byteLen);
  push(obj5Head);
  push(contentStream);
  push(obj5Tail);

  const xrefPos = byteLen;
  let xrefStr = `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    xrefStr += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  const trailerStr = `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

  push(enc.encode(xrefStr + trailerStr));

  return new Blob(chunks, { type: 'application/pdf' });
}

/**
 * Builds and downloads an A4 Hebrew PDF report documenting the comparison results.
 * @param {object} L - Result object returned by compare(original, fake)
 * @param {object} edits - Result object returned by findEdits(L, sensitivity)
 * @param {number} [sensitivity=DEFAULT_SENSITIVITY] - Current sensitivity setting
 */
export function downloadPdfReport(L, edits, sensitivity = DEFAULT_SENSITIVITY) {
  const canvas = renderReportCanvas(L, edits, sensitivity);
  const blob = canvasToPdfBlob(canvas);
  const url = URL.createObjectURL(blob);

  const stamp = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `HerProof-Report-${stamp}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(() => URL.revokeObjectURL(url), 5000);
}