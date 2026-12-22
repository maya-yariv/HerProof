// Comparison result: identity percentage, explanation, both images and the proof image
import { useEffect, useMemo, useRef, useState } from 'react';
import { findEdits, paintEdits, makeProof, DEFAULT_SENSITIVITY, headlineFor } from '../lib/compare.js';
import { getMessage } from '../lib/messages.js';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import logoImg from '../assets/herproof-logo-3.png';

async function waitForImages(container) {
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map(async (img) => {
      if (!img.complete) {
        await new Promise((resolve) => {
          img.addEventListener('load', resolve, { once: true });
          img.addEventListener('error', resolve, { once: true });
        });
      }
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // מתעלמים אם הדפדפן לא תומך ב-decode עבור data URL מסוים
        }
      }
    })
  );
}

export async function downloadReportPdf(element, filename = 'HerProof-Report.pdf') {
  if (!element) return;

  async function makeTransparentLogoUrl(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth || img.width;
        c.height = img.naturalHeight || img.height;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);

        const imageData = ctx.getImageData(0, 0, c.width, c.height);
        const data = imageData.data;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          // הפיכת רקע לבן/כמעט לבן לשקוף עם ריכוך קצוות עדין
          if (r > 242 && g > 242 && b > 242) {
            data[i + 3] = 0;
          } else if (r > 222 && g > 222 && b > 222) {
            const avg = (r + g + b) / 3;
            const alpha = Math.max(0, Math.min(1, (242 - avg) / 20));
            data[i + 3] = Math.round(data[i + 3] * alpha);
          }
        }

        ctx.putImageData(imageData, 0, 0);
        resolve(c.toDataURL('image/png'));
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

  // שכפול לקונטיינר נקי ברוחב A4 כדי ש-html2canvas לא יושפע מ-left:-10000px או מ-transforms חיצוניים
  const sandbox = document.createElement('div');
  sandbox.style.position = 'fixed';
  sandbox.style.left = '0';
  sandbox.style.top = '0';
  sandbox.style.width = '794px';
  sandbox.style.opacity = '0';
  sandbox.style.pointerEvents = 'none';
  sandbox.style.zIndex = '-1';
  sandbox.style.background = '#fdfaf9';

  const clone = element.cloneNode(true);
  clone.style.position = 'static';
  clone.style.left = 'auto';
  clone.style.top = 'auto';
  clone.style.width = '794px';
  clone.style.transform = 'none';
  sandbox.appendChild(clone);
  document.body.appendChild(sandbox);

  try {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
const logoEl = clone.querySelector('img[data-pdf-logo="true"]');
    if (logoEl) {
      logoEl.src = await makeTransparentLogoUrl(logoImg);
    }
    await waitForImages(clone);
    const canvas = await html2canvas(clone, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#fdfaf9',
      width: 794,
      windowWidth: 794,
      scrollX: 0,
      scrollY: 0,
      logging: false,
    });

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 8;
    const usableWidth = pageWidth - margin * 2;
    const usableHeight = pageHeight - margin * 2;

    const paintBeigePage = () => {
      pdf.setFillColor(253, 250, 249);
      pdf.rect(0, 0, pageWidth, pageHeight, 'F');
    };

    const imgHeightMm = (canvas.height * usableWidth) / canvas.width;

    // אם הדוח קרוב לעמוד אחד — התאמה לעמוד בודד מונעת חיתוך שורות באמצע
    if (imgHeightMm <= usableHeight * 1.12) {
      paintBeigePage();
      const scaleRatio = Math.min(1, usableHeight / imgHeightMm);
      const drawW = usableWidth * scaleRatio;
      const drawH = imgHeightMm * scaleRatio;
      const x = (pageWidth - drawW) / 2;
      const y = margin;
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', x, y, drawW, drawH, undefined, 'FAST');
    } else {
      // חלוקה נקייה לפי גובה פיקסלים שמתאים לעמוד A4
      const pxPerMm = canvas.width / usableWidth;
      const sliceHeightPx = Math.floor(usableHeight * pxPerMm);
      let offsetY = 0;
      let pageIndex = 0;

      while (offsetY < canvas.height) {
        if (pageIndex > 0) pdf.addPage();
        paintBeigePage();

        const currentSliceH = Math.min(sliceHeightPx, canvas.height - offsetY);
        const sliceCanvas = document.createElement('canvas');
        sliceCanvas.width = canvas.width;
        sliceCanvas.height = currentSliceH;
        const sctx = sliceCanvas.getContext('2d');
        sctx.fillStyle = '#fdfaf9';
        sctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
        sctx.drawImage(
          canvas,
          0,
          offsetY,
          canvas.width,
          currentSliceH,
          0,
          0,
          canvas.width,
          currentSliceH
        );

        const sliceHeightMm = currentSliceH / pxPerMm;
        pdf.addImage(
          sliceCanvas.toDataURL('image/png'),
          'PNG',
          margin,
          margin,
          usableWidth,
          sliceHeightMm,
          undefined,
          'FAST'
        );

        offsetY += currentSliceH;
        pageIndex += 1;
      }
    }

    return new File([pdf.output('blob')], filename, { type: 'application/pdf' });
  } finally {
    sandbox.remove();
  }
}

export default function Result({ comparison: L, assessment, onReportReady }) {
  const [sensitivity] = useState(DEFAULT_SENSITIVITY);
  const [cover, setCover] = useState(true);
  const refA = useRef(null);
  const refB = useRef(null);
  const reportRef = useRef(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [isPreparingPdf, setIsPreparingPdf] = useState(false);
  const [reportFile, setReportFile] = useState(null);
  const [pdfImages, setPdfImages] = useState({ a: '', b: '' });

  const reportMeta = useMemo(() => {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const dateStr = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`;
    const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    return {
      id: `HP-${now.getFullYear()}-${randomNum}`,
      dateStr,
      timeStr,
    };
  }, [L, assessment?.isSource]);

  const edits = useMemo(() => {
    if (!L) return null;
    return findEdits(L, sensitivity);
  }, [L, sensitivity]);

  const proof = useMemo(() => {
    if (!L || !edits || !assessment?.isSource) return null;
    return makeProof(L, { ...edits, samePercent: assessment.samePercent });
  }, [L, edits, assessment]);

  useEffect(() => {
    if (!L || !edits) return;
    for (const [ref, src, paint] of [
      [refA, L.cA, false],
      [refB, L.cB, true],
    ]) {
      const c = ref.current;
      if (!c || !src) continue;
      c.width = L.W;
      c.height = L.H;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(src, 0, 0);
      if (paint && assessment?.isSource) paintEdits(ctx, L, edits.mask, cover);
    }
    setPdfImages({
      a: refA.current ? refA.current.toDataURL('image/png') : '',
      b: refB.current ? refB.current.toDataURL('image/png') : '',
    });
  }, [L, edits, cover, assessment, proof]);

  useEffect(() => {
    if (!assessment?.isSource || !pdfImages.a || !reportRef.current) return undefined;
    let cancelled = false;
    setReportFile(null);
    onReportReady?.(null);
    setIsPreparingPdf(true);
    downloadReportPdf(reportRef.current, `HerProof-${reportMeta.id}.pdf`)
      .then((file) => {
        if (cancelled) return;
        setReportFile(file);
        onReportReady?.(file);
      })
      .catch((error) => {
        console.error('PDF preparation failed:', error);
      })
      .finally(() => {
        if (!cancelled) setIsPreparingPdf(false);
      });
    return () => {
      cancelled = true;
    };
  }, [assessment?.isSource, pdfImages.a, pdfImages.b, cover, reportMeta.id, onReportReady]);

  const saveReportFile = () => {
    if (!reportFile) return;
    const url = URL.createObjectURL(reportFile);
    const link = document.createElement('a');
    link.href = url;
    link.download = reportFile.name;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadPdf = () => {
    if (!reportFile || isDownloadingPdf) return;
    try {
      setIsDownloadingPdf(true);
      saveReportFile();
    } catch (err) {
      console.error('PDF export failed:', err);
      alert('לא הצלחנו להוריד את קובץ ה-PDF. נסי שוב או בדקי את הקונסול.');
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  if (!L || !assessment) {
    return (
      <section className="band">
        <p className="vt">אין נתוני השוואה להצגה</p>
        <p className="quiet">חזרי לשלב 2 ובחרי תמונה מקורית או סריקה להשוואה.</p>
      </section>
    );
  }

  const { title, body } = getMessage(assessment);
  const head = headlineFor(assessment.samePercent);
  const editedPercent = Math.max(0, 100 - (assessment?.samePercent ?? 0));
  // The fallback alignment is less precise than OpenCV, so the result is weaker evidence.
  const usedFallback = Boolean(L.match?.method) && L.match.method !== 'opencv';

  return (
    <section className="band report-printable">
      <div className="print-only-header">
        <h2>HerProof — דוח בדיקת אותנטיות והשוואת תמונות</h2>
        <p className="quiet small">
          מזהה דוח: <b>{reportMeta.id}</b> · מועד הפקה: {reportMeta.dateStr}, {reportMeta.timeStr}
        </p>
      </div>

      <h2 className="no-print" style={{ marginBottom: 14 }}>בדיקה והוכחה: ממצאי השוואה</h2>

      <div className={`verdict${assessment.isSource ? '' : ' verdict--no-source'}`}>
        {assessment.isSource && (
          <div className="big">
            {head.value}%
            <small>{head.label}</small>
          </div>
        )}
        <div className="verdict__copy">
          <p className="vt">{title}</p>
          {usedFallback && (
            <p className="quiet small">
              לא הצלחנו לטעון את כלי היישור המדויק, ולכן התוצאה פחות אמינה. כדאי לרענן את הדף ולנסות שוב.
            </p>
          )}
          <p className="quiet">{body}</p>
        </div>
      </div>

      <div className="pair">
        <figure>
          <figcaption style={{ marginBottom: 6, fontWeight: 700, color: 'var(--ink)' }}>
            המקור
          </figcaption>
          <canvas ref={refA} />
        </figure>
        <figure>
          <figcaption style={{ marginBottom: 6, fontWeight: 700, color: 'var(--ink)' }}>
            {assessment.isSource
              ? 'התמונה שהופצה, אחרי יישור (אזורים שנערכו מסומנים)'
              : 'התמונה שהופצה, אחרי ניסיון יישור'}
          </figcaption>
          <canvas ref={refB} />
        </figure>
      </div>

      {assessment.isSource && (
        <div className="ctl no-print" style={{ justifyContent: 'center' }}>
          <label style={{ cursor: 'pointer', fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={cover}
              onChange={(e) => setCover(e.target.checked)}
            />
            לכסות את האזורים שנערכו
          </label>
        </div>
      )}

      {assessment.isSource && (
        <div className="report-summary-card">
          {proof && (
            <img
              src={proof}
              alt="תמונת הוכחה"
              className="report-summary-thumb"
            />
          )}
          <div className="report-summary-body">
            <div className="report-summary-title">דוח בדיקה מס&apos; {reportMeta.id}</div>
            <div className="quiet small">
              מועד הפקה: {reportMeta.dateStr}, {reportMeta.timeStr} · עיבוד מקומי בדפדפן
            </div>
            <p className="report-disclaimer">
              הבהרה: דוח זה הופק באופן אוטומטי ואינו מהווה חוות דעת משפטית, מקצועית או עדות פורנזית מוסמכת, ואינו מחליף חוות דעת של בית משפט.
            </p>
            <div className="no-print" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="btn-primary"
                disabled={isDownloadingPdf || isPreparingPdf || !reportFile}
                onClick={handleDownloadPdf}
              >
                {isPreparingPdf || !reportFile ? 'מכין PDF…' : isDownloadingPdf ? 'מוריד PDF…' : 'הורדת דוח מפורט (PDF)'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* תבנית PDF ייעודית — פריסה יציבה לייצוא */}
      <div
        ref={reportRef}
        dir="rtl"
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-10000px',
          top: 0,
          width: '794px',
          background: '#fdfaf9',
          color: '#2b2333',
          fontFamily: "'Heebo', system-ui, sans-serif",
          padding: '28px',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            background: '#fdfaf9',
            border: '1.5px solid #e7dce4',
            borderRadius: '20px',
            padding: '24px 28px',
          }}
        >
          {/* כותרת ולוגו */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '20px',
              borderBottom: '2px solid #f2e4ed',
              paddingBottom: '16px',
              marginBottom: '18px',
            }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#2b2333' }}>
                דוח השוואה מפורט — HerProof
              </div>
              <div style={{ fontSize: '13px', color: '#695e73', marginTop: '4px' }}>
                מזהה דוח: <strong>{reportMeta.id}</strong>
              </div>
            </div>
         <img
              data-pdf-logo="true"
              src={logoImg}
              alt="לוגו HerProof"
              style={{
                height: '116px',
                width: 'auto',
                maxWidth: '280px',
                objectFit: 'contain',
                display: 'block',
                flexShrink: 0,
                marginTop: '-26px',
                marginBottom: '-14px',
                position: 'relative',
                zIndex: 1,
              }}
            />
          </div>

          {/* פרטי בדיקה */}
          <div style={{ fontSize: '14px', lineHeight: 1.75, marginBottom: '20px' }}>
            <div><strong>תאריך ושעה:</strong> {reportMeta.dateStr}, {reportMeta.timeStr}</div>
            <div><strong>אופן עיבוד:</strong> 100% עיבוד מקומי בדפדפן — שום קובץ לא נשמר בשרת.</div>
            {assessment.isSource && (
              <div><strong>אחוז התאמה לתמונה המקורית:</strong> {head.value}%</div>
            )}
            <div><strong>ממצא עיקרי:</strong> {title}</div>
            <div>
              <strong>פירוט אזור העריכה שסומן:</strong>{' '}
              {assessment.isSource
                ? cover
                  ? 'אזורים שזוהו כערוכים מוצגים/מכוסים בתצוגת ההוכחה לפי בחירת המשתמש.'
                  : 'אזורים שזוהו כערוכים מסומנים להשוואה חזותית.'
                : 'לא זוהתה התאמת מקור מובהקת להדגשת עריכה.'}
            </div>
          </div>

          {/* שתי תמונות זו לצד זו (flex יציב יותר ב-html2canvas) */}
          <div
            style={{
              display: 'flex',
              gap: '16px',
              marginBottom: '20px',
              alignItems: 'stretch',
            }}
          >
            <div
              style={{
                flex: 1,
                border: '1.5px solid #e7dce4',
                borderRadius: '16px',
                padding: '14px',
                background: '#fbf7fa',
                textAlign: 'center',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '15px', marginBottom: '10px' }}>
                התמונה שהופצה
              </div>
              {pdfImages.b && (
                <img
                  src={pdfImages.b}
                  alt="התמונה שהופצה"
                  style={{
                    width: '100%',
                    height: '220px',
                    objectFit: 'contain',
                    borderRadius: '12px',
                    background: '#fdfaf9',
                    display: 'block',
                  }}
                />
              )}
              <div style={{ fontSize: '12px', color: '#695e73', marginTop: '8px' }}>
                {assessment.isSource ? 'אחרי יישור וסימון עריכה' : 'אחרי ניסיון יישור'}
              </div>
            </div>

            <div
              style={{
                flex: 1,
                border: '1.5px solid #e7dce4',
                borderRadius: '16px',
                padding: '14px',
                background: '#fbf7fa',
                textAlign: 'center',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '15px', marginBottom: '10px' }}>
                התמונה המקורית
              </div>
              {pdfImages.a && (
                <img
                  src={pdfImages.a}
                  alt="התמונה המקורית"
                  style={{
                    width: '100%',
                    height: '220px',
                    objectFit: 'contain',
                    borderRadius: '12px',
                    background: '#fdfaf9',
                    display: 'block',
                  }}
                />
              )}
              <div style={{ fontSize: '12px', color: '#695e73', marginTop: '8px' }}>
                נבחרה להשוואה
              </div>
            </div>
          </div>

          {/* הבהרה תחתונה */}
          <div
            style={{
              background: '#f7f1f5',
              border: '1px solid #e7dce4',
              borderRadius: '14px',
              padding: '12px 16px',
              fontSize: '12.5px',
              lineHeight: 1.6,
              color: '#2b2333',
            }}
          >
            <strong>הבהרה:</strong> דוח זה נוצר ככלי תיעוד והשוואה ראשוני עבור המשתמשת ועבור גורמי תמיכה/סיוע, ואינו מהווה חוות דעת משפטית, פורנזית או רשמית.
          </div>
        </div>
      </div>
    </section>
  );
}
