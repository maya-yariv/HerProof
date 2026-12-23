// Comparison result: identity percentage, explanation, both images and the proof image
import { useEffect, useMemo, useRef, useState } from 'react';
import { findEdits, paintEdits, makeProof, DEFAULT_SENSITIVITY, headlineFor } from '../lib/compare.js';
import { getMessage } from '../lib/messages.js';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import logoImg from '../assets/herproof-logo-3.png';
import { t } from '../lib/i18n.js';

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

export default function Result({ comparison: L, assessment, onReportReady, locale = 'he' }) {
  const copy = locale === 'en' ? {
 empty:'No comparison data to display',retry:'Go back to step 2 and choose an original image or search your gallery.',title:'Review and evidence: comparison results',original:'Original image',sharedEdited:'Shared image after alignment (edited areas marked)',shared:'Shared image after alignment attempt',fallback:'The precise alignment tool could not load, so this result may be less reliable. Refresh and try again.',cover:'Cover areas that appear edited',proof:'Comparison proof image',preparing:'Preparing PDF…',downloading:'Downloading PDF…',download:'Download detailed report (PDF)',exportError:'Could not download the PDF. Please try again.',disclaimer:'This report is generated automatically. It is not legal, professional, or forensic advice or evidence, and does not replace a court assessment.',reportTitle:'Detailed comparison report — HerProof',reportHeader:'Authenticity and image comparison report',reportId:'Report ID:',dateTime:'Date and time:',processing:'Processing is 100% local in your browser — no files are saved on a server.',samePercent:'Similarity to original image:',finding:'Main finding:',editDetails:'Marked areas:',sharedLabel:'Shared image',sharedAfter:'After alignment and edit marking',sharedAttempt:'After alignment attempt',originalLabel:'Original image',selectedForComparison:'Selected for comparison',clarification:'This is an initial comparison record for the user and support providers. It is not legal, forensic, or official advice.',covered:'Areas identified as edited are covered in the proof image, as selected by the user.',visible:'Areas identified as edited are marked for visual comparison.',noMatch:'No clear source match was identified for marking.',
} : locale === 'ar' ? {
 empty:'لا توجد بيانات مقارنة لعرضها',retry:'عودي إلى الخطوة 2 واختاري صورة أصلية أو ابحثي في معرض الصور.',title:'مراجعة النتائج وتوثيقها: نتائج المقارنة',original:'الصورة الأصلية',sharedEdited:'الصورة المتداولة بعد المحاذاة (المناطق المعدّلة محددة)',shared:'الصورة المتداولة بعد محاولة المحاذاة',fallback:'تعذّر تحميل أداة المحاذاة الدقيقة، لذا قد تكون النتيجة أقل موثوقية. حدّثي الصفحة وحاولي مرة أخرى.',cover:'تغطية المناطق التي تبدو معدّلة',proof:'صورة توثيق المقارنة',preparing:'جارٍ إعداد PDF…',downloading:'جارٍ تنزيل PDF…',download:'تنزيل تقرير مفصل (PDF)',exportError:'تعذّر تنزيل PDF. حاولي مرة أخرى.',disclaimer:'أُعدّ هذا التقرير تلقائيًا. وهو ليس رأيًا أو دليلًا قانونيًا أو مهنيًا أو جنائيًا، ولا يحل محل تقييم المحكمة.',reportTitle:'تقرير مقارنة مفصل — HerProof',reportHeader:'تقرير أصالة الصور ومقارنتها',reportId:'رقم التقرير:',dateTime:'التاريخ والوقت:',processing:'تتم المعالجة محليًا بالكامل في المتصفح ولا تُحفظ الملفات على خادم.',samePercent:'نسبة التشابه مع الصورة الأصلية:',finding:'النتيجة الرئيسية:',editDetails:'تفاصيل المناطق المحددة:',sharedLabel:'الصورة المتداولة',sharedAfter:'بعد المحاذاة وتحديد التعديلات',sharedAttempt:'بعد محاولة المحاذاة',originalLabel:'الصورة الأصلية',selectedForComparison:'تم اختيارها للمقارنة',clarification:'هذا سجل أولي للمقارنة أُعدّ للمستخدمة وجهات الدعم، وليس رأيًا قانونيًا أو جنائيًا أو رسميًا.',covered:'تُغطى المناطق التي حُددت على أنها معدّلة في صورة التوثيق وفق اختيار المستخدمة.',visible:'تُحدد المناطق التي تبدو معدّلة لتسهيل المقارنة البصرية.',noMatch:'لم يتم تحديد تطابق واضح مع صورة أصلية لوضع علامة عليه.',
} : {
 empty:'אין נתוני השוואה להצגה',retry:'חזרי לשלב 2 ובחרי תמונת מקור או סרקי את הגלריה.',title:'בדיקה ותיעוד: ממצאי ההשוואה',original:'התמונה המקורית',sharedEdited:'התמונה שהופצה, לאחר יישור (אזורים שנערכו מסומנים)',shared:'התמונה שהופצה, לאחר ניסיון יישור',fallback:'לא הצלחנו לטעון את כלי היישור המדויק, ולכן התוצאה פחות אמינה. כדאי לרענן את הדף ולנסות שוב.',cover:'לכסות את האזורים שנראים ערוכים',proof:'תמונת הוכחה',preparing:'מכין PDF…',downloading:'מוריד PDF…',download:'הורדת דוח מפורט (PDF)',exportError:'לא הצלחנו להוריד את קובץ ה-PDF. נסי שוב.',disclaimer:'הדוח הופק באופן אוטומטי. הוא אינו חוות דעת או ראיה משפטית, מקצועית או פורנזית, ואינו מחליף חוות דעת של בית משפט.',reportTitle:'דוח השוואה מפורט — HerProof',reportHeader:'דוח בדיקת אותנטיות והשוואת תמונות',reportId:'מזהה דוח:',dateTime:'תאריך ושעה:',processing:'עיבוד מקומי מלא בדפדפן — שום קובץ אינו נשמר בשרת.',samePercent:'אחוז התאמה לתמונה המקורית:',finding:'ממצא עיקרי:',editDetails:'פירוט האזורים שסומנו:',sharedLabel:'התמונה שהופצה',sharedAfter:'לאחר יישור וסימון עריכות',sharedAttempt:'לאחר ניסיון יישור',originalLabel:'התמונה המקורית',selectedForComparison:'נבחרה להשוואה',clarification:'הבהרה: זהו תיעוד והשוואה ראשוניים עבור המשתמשת וגורמי תמיכה, ואינו מהווה חוות דעת משפטית, פורנזית או רשמית.',covered:'אזורים שזוהו כערוכים מכוסים בתמונת ההוכחה לפי בחירת המשתמשת.',visible:'אזורים שזוהו כערוכים מסומנים להשוואה חזותית.',noMatch:'לא זוהתה התאמה ברורה למקור שאפשר לסמן.',
};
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
        <p className="vt">{copy.empty}</p>
        <p className="quiet">{copy.retry}</p>
      </section>
    );
  }

  const { title, body } = getMessage(assessment, locale);
  const head = headlineFor(assessment.samePercent);
  const editedPercent = Math.max(0, 100 - (assessment?.samePercent ?? 0));
  // The fallback alignment is less precise than OpenCV, so the result is weaker evidence.
  const usedFallback = Boolean(L.match?.method) && L.match.method !== 'opencv';

  return (
    <section className="band report-printable" dir={locale === 'en' ? 'ltr' : 'rtl'}>
      <div className="print-only-header">
        <h2>HerProof — {copy.reportHeader}</h2>
        <p className="quiet small">
          {copy.reportId} <b>{reportMeta.id}</b> · {copy.dateTime} {reportMeta.dateStr}, {reportMeta.timeStr}
        </p>
      </div>

      <h2 className="no-print" style={{ marginBottom: 14 }}>{copy.title}</h2>

      <div className={`verdict${assessment.isSource ? '' : ' verdict--no-source'}`}>
        {assessment.isSource && (
          <div className="big">
            {head.value}%
            <small>{locale === 'he' ? head.label : t(locale, 'matchPercent')}</small>
          </div>
        )}
        <div className="verdict__copy">
          <p className="vt">{title}</p>
          {usedFallback && (
            <p className="quiet small">{copy.fallback}</p>
          )}
          <p className="quiet">{body}</p>
        </div>
      </div>

      <div className="pair">
        <figure>
          <figcaption style={{ marginBottom: 6, fontWeight: 700, color: 'var(--ink)' }}>{copy.original}</figcaption>
          <canvas ref={refA} />
        </figure>
        <figure>
          <figcaption style={{ marginBottom: 6, fontWeight: 700, color: 'var(--ink)' }}>{assessment.isSource ? copy.sharedEdited : copy.shared}</figcaption>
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
            {copy.cover}</label>
        </div>
      )}

      {assessment.isSource && (
        <div className="report-summary-card">
          {proof && (
            <img
              src={proof}
              alt={locale === 'en' ? 'Comparison proof image' : locale === 'ar' ? 'صورة توثيق المقارنة' : 'תמונת הוכחה'}
              className="report-summary-thumb"
            />
          )}
          <div className="report-summary-body">
            <div className="report-summary-title">{copy.reportTitle} · {reportMeta.id}</div>
            <div className="quiet small">{copy.dateTime} {reportMeta.dateStr}, {reportMeta.timeStr}</div>
            <p className="report-disclaimer">{copy.disclaimer}</p>
            <div className="no-print" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="btn-primary"
                disabled={isDownloadingPdf || isPreparingPdf || !reportFile}
                onClick={handleDownloadPdf}
              >
                {isPreparingPdf || !reportFile ? copy.preparing : isDownloadingPdf ? copy.downloading : copy.download}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* תבנית PDF ייעודית — פריסה יציבה לייצוא */}
      <div
        ref={reportRef}
        dir={locale === 'en' ? 'ltr' : 'rtl'}
        lang={locale}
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
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#2b2333' }}>{copy.reportTitle}</div>
              <div style={{ fontSize: '13px', color: '#695e73', marginTop: '4px' }}>{copy.reportId} <strong>{reportMeta.id}</strong></div>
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
            <div><strong>{copy.dateTime}</strong> {reportMeta.dateStr}, {reportMeta.timeStr}</div>
            <div><strong>{copy.processing}</strong></div>
            {assessment.isSource && <div><strong>{copy.samePercent}</strong> {head.value}%</div>}
            <div><strong>{copy.finding}</strong> {title}</div>
            <div><strong>{copy.editDetails}</strong>{' '}{assessment.isSource ? (cover ? copy.covered : copy.visible) : copy.noMatch}</div>
          </div>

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
                {copy.sharedLabel}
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
                {assessment.isSource ? copy.sharedAfter : copy.sharedAttempt}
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
                {copy.originalLabel}
              </div>
              {pdfImages.a && (
                <img
                  src={pdfImages.a}
                  alt={copy.originalLabel}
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
                {copy.selectedForComparison}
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
            {copy.clarification}
          </div>
        </div>
      </div>
    </section>
  );
}
