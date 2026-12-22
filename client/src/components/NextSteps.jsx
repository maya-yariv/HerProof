import { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import { DEFAULT_SENSITIVITY, findEdits, makeProof } from '../lib/compare.js';

const options = [
  { id: 'urgent', title: 'עזרה דחופה' },
  { id: 'evidence', title: 'לשמור תיעוד' },
  { id: 'trusted', title: 'לספר למישהי או למישהו שסומכים עליו' },
  { id: 'platforms', title: 'לדווח בפלטפורמה' },
  { id: 'support', title: 'לפנות למוקד או לקבל תמיכה' },
  { id: 'tools', title: 'לצמצם הפצה של תמונות אינטימיות' },
  { id: 'unsure', title: 'לא בטוחה מה לבחור?' },
];

const externalLinks = {
  instagram: {
    label: 'פתיחת עמוד העזרה של Instagram',
    url: 'https://help.instagram.com/192435014247952/?cms_platform=mobile-touch&helpref=platform_switcher&locale=he_IL',
  },
  facebook: {
    label: 'הנחיות Meta לדיווח ב־Facebook',
    url: 'https://www.facebook.com/help/1380418588640631?locale=he_IL',
  },
  whatsappExport: {
    label: 'איך מייצאים שיחה ב־WhatsApp',
    url: 'https://faq.whatsapp.com/1180414079177245/?cms_platform=web&locale=he_IL',
  },
  whatsappReport: {
    label: 'איך מדווחים או חוסמים ב־WhatsApp',
    url: 'https://faq.whatsapp.com/1142481766359885/?cms_platform=web&locale=he_IL',
  },
  tiktok: {
    label: 'פתיחת עמוד התמיכה של TikTok',
    url: 'https://www.tiktok.com/support/faq_detail?id=7611812701534362124&category=web_privacy_user_safety&lang=he-IL',
  },
  telegram: {
    label: 'איך מדווחים על הודעה ב־Telegram',
    url: 'https://telegram.org/faq/he',
  },
  form105: {
    label: 'פתיחת טופס הפנייה המקוון של 105',
    url: 'https://govforms.gov.il/mw/forms/moked105%40police.gov.il',
  },
  eran: {
    label: 'אפשרויות הפנייה לער״ן',
    url: 'https://www.eran.org.il/online-emotional-help/',
  },
  stopNcii: {
    label: 'כניסה ל־StopNCII',
    url: 'https://stopncii.org/create-your-case/',
  },
  takeItDown: {
    label: 'כניסה ל־Take It Down',
    url: 'https://takeitdown.ncmec.org/',
  },
};

const platformLinks = [
  { id: 'instagram', name: 'Instagram' },
  { id: 'facebook', name: 'Facebook' },
  { id: 'whatsapp', name: 'WhatsApp' },
  { id: 'tiktok', name: 'TikTok' },
  { id: 'telegram', name: 'Telegram' },
];

function PlatformMark({ id }) {
  const common = { viewBox: '0 0 32 32', 'aria-hidden': true, focusable: false };
  if (id === 'instagram') return <svg {...common}><rect x="4" y="4" width="24" height="24" rx="7" fill="none" stroke="currentColor" strokeWidth="2.5" /><circle cx="16" cy="16" r="5.5" fill="none" stroke="currentColor" strokeWidth="2.5" /><circle cx="23.5" cy="8.8" r="1.7" fill="currentColor" /></svg>;
  if (id === 'facebook') return <svg {...common}><circle cx="16" cy="16" r="13" fill="currentColor" /><path d="M18.4 27V17.2h3.3l.5-3.8h-3.8V11c0-1.1.3-1.9 1.9-1.9h2V5.7c-.4-.1-1.6-.2-3-.2-3 0-5.1 1.8-5.1 5.3v2.6h-3.4v3.8h3.4V27h4.2Z" fill="white" /></svg>;
  if (id === 'whatsapp') return <svg {...common}><path d="M26.4 15.7a10.4 10.4 0 0 1-15.4 9.1L5 26.5l1.8-5.8a10.4 10.4 0 1 1 19.6-5Z" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinejoin="round" /><path d="M12.1 10.8c-.4.1-.9.7-1 1.1-.2.4-.2.9.1 1.5.7 1.5 2.5 3.6 4.5 4.6 1.6.8 2.8 1.1 3.6.7.6-.3 1.2-1 1.3-1.5.1-.3 0-.5-.3-.7l-2-1c-.3-.1-.5-.1-.7.2l-.8 1c-.2.2-.4.2-.7.1-1.2-.5-2.1-1.3-2.9-2.4-.2-.3-.2-.5 0-.7l.6-.7c.2-.2.2-.4.1-.7l-.9-2.1c-.2-.4-.5-.5-.9-.4Z" fill="currentColor" /></svg>;
  if (id === 'tiktok') return <svg {...common}><path d="M19 4v15.1a5.5 5.5 0 1 1-4-5.3v4.1a1.7 1.7 0 1 0 0 2.4V4h4c.4 3.2 2.2 5.1 5 5.6v4.1c-2-.2-3.7-1-5-2.3V4Z" fill="currentColor" /></svg>;
  return <svg {...common}><path d="M27.2 5.7 23.3 26c-.3 1.4-1.1 1.7-2.2 1.1l-6.1-4.5-2.9 2.8c-.3.3-.6.6-1.2.6l.4-6.2L22.6 9.5c.5-.4-.1-.7-.7-.3L8.7 17.4l-6-1.9c-1.3-.4-1.3-1.3.3-1.9L26.3 4.3c1.1-.4 2.1.3 1.7 1.4Z" fill="currentColor" /></svg>;
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function proofBlob(comparison, assessment) {
  if (!comparison || !assessment?.isSource) return null;
  const edits = findEdits(comparison, DEFAULT_SENSITIVITY);
  const dataUrl = makeProof(comparison, { ...edits, samePercent: assessment.samePercent });
  const [metadata, encoded] = dataUrl.split(',');
  const mimeType = metadata.match(/data:(.*?);base64/)?.[1] || 'image/png';
  const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
  return new File([bytes], 'HerProof-proof.png', { type: mimeType });
}

async function writeFile(directory, file) {
  const dot = file.name.lastIndexOf('.');
  const stem = dot > 0 ? file.name.slice(0, dot) : file.name;
  const extension = dot > 0 ? file.name.slice(dot) : '';
  let name = file.name;
  let suffix = 2;
  while (true) {
    try {
      await directory.getFileHandle(name);
      name = `${stem} (${suffix})${extension}`;
      suffix += 1;
    } catch (error) {
      if (error.name !== 'NotFoundError') throw error;
      break;
    }
  }
  const handle = await directory.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  await writable.write(file);
  await writable.close();
}

async function makeArchive(files, proof) {
  const zip = new JSZip();
  if (proof) zip.file(proof.name, proof);
  files.forEach((file) => zip.file(file.name, file));
  return zip.generateAsync({ type: 'blob' });
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function downloadInstructions() {
  const content = document.querySelector('.next-steps-options');
  if (!content) return;
  const sections = Array.from(content.querySelectorAll('.next-steps-option')).map((section) => {
    const title = section.querySelector('.next-steps-option__heading')?.innerText || '';
    const panel = section.querySelector('.next-steps-panel');
    const clone = panel.cloneNode(true);
    clone.hidden = false;
    clone.querySelectorAll('button').forEach((button) => {
      const replacement = document.createElement('span');
      replacement.textContent = button.textContent;
      button.replaceWith(replacement);
    });
    return `<section><h2>${escapeHtml(title)}</h2>${clone.innerHTML}</section>`;
  }).join('');
  const links = Object.values(externalLinks).map((link) => `<li><a href="${escapeHtml(link.url)}">${escapeHtml(link.label)}</a></li>`).join('');
  const html = `<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>הנחיות HerProof</title><style>body{font-family:Arial,sans-serif;max-width:850px;margin:32px auto;padding:0 20px;color:#211b31;line-height:1.7}h1,h2{color:#382b67}section{border:1px solid #d9d0e4;border-radius:14px;padding:16px;margin:14px 0}a{color:#315b9b;overflow-wrap:anywhere}blockquote{border-right:4px solid #a35b8b;padding:8px 16px;background:#f8f3fa}ul{padding-right:24px}</style><h1>מה אפשר לעשות עכשיו?</h1><p>זה לא באשמתך, ואת לא לבד. את לא חייבת לעשות הכול — אפשר לבחור צעד אחד ולהתקדם בקצב שלך.</p>${sections}<section><h2>קישורים שימושיים</h2><ul>${links}</ul></section></html>`;
  saveBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), 'HerProof-הנחיות.html');
}

export default function NextSteps({ comparison, assessment }) {
  const [openOption, setOpenOption] = useState(null);
  const [pendingLink, setPendingLink] = useState(null);
  const [archiveStatus, setArchiveStatus] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState('');
  const [selectedDirectory, setSelectedDirectory] = useState(null);
  const [email, setEmail] = useState('');
  const evidenceInputRef = useRef(null);
  const fallbackInputRef = useRef(null);
  const headingRefs = useRef(new Map());

  useEffect(() => {
    if (!openOption) return;
    const heading = headingRefs.current.get(openOption);
    if (heading) requestAnimationFrame(() => heading.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }, [openOption]);

  async function copyShareText() {
    const text = 'היי, רציתי לשתף אותך במשהו אישי שקרה לי ברשת ומדאיג אותי. לא פשוט לי לדבר על זה, ואני עדיין לא יודעת מה לעשות. חשוב לי לא להתמודד עם זה לבד. אפשר לדבר בפרטיות? אני צריכה עזרה לחשוב על מה לעשות עכשיו. אולי אצטרך גם עזרה בשמירת תיעוד או בפנייה למקום המתאים.';
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('Clipboard unavailable');
      }
      setCopyStatus('הנוסח הועתק.');
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.append(textarea);
        textarea.select();
        const copied = document.execCommand('copy');
        textarea.remove();
        if (!copied) throw new Error('Clipboard unavailable');
        setCopyStatus('הנוסח הועתק.');
      } catch {
        setCopyStatus('לא הצלחנו להעתיק. אפשר לסמן ולהעתיק את הנוסח ידנית.');
      }
    }
  }

  function askToOpen(link) {
    setPendingLink(link);
  }

  useEffect(() => {
    if (!pendingLink) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setPendingLink(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [pendingLink]);

  function confirmExternalLink() {
    if (!pendingLink) return;
    window.open(pendingLink.url, '_blank', 'noopener,noreferrer');
    setPendingLink(null);
  }

  async function createEvidenceFolder() {
    setArchiveStatus('');
    setSaveProgress('פותחת חלון לבחירת מיקום…');
    setSelectedDirectory(null);
    setIsSaving(true);
    try {
      if (typeof window.showDirectoryPicker !== 'function') {
        setSelectedDirectory(null);
        setArchiveStatus('הדפדפן לא תומך בבחירת תיקייה. בחרי את הקבצים שתרצי לשמור, ויירד קובץ HERPROOF.zip.');
        fallbackInputRef.current?.click();
        return;
      }

      const parent = await window.showDirectoryPicker({ mode: 'readwrite', startIn: 'desktop' });
      setSaveProgress('יוצרת תיקיית HERPROOF…');
      let folder;
      try {
        folder = await parent.getDirectoryHandle('HERPROOF');
        if (!window.confirm('כבר קיימת תיקיית HERPROOF במיקום הזה. להוסיף אליה את הקבצים?')) return;
      } catch (error) {
        if (error.name !== 'NotFoundError') throw error;
        folder = await parent.getDirectoryHandle('HERPROOF', { create: true });
      }
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const proof = proofBlob(comparison, assessment);
      if (proof) {
        setSaveProgress('שומרת את קובץ תוצאות הבדיקה…');
        await writeFile(folder, proof);
      }
      setSelectedDirectory(folder);
      setSaveProgress('');
      setArchiveStatus(proof
        ? 'תיקיית HERPROOF נוצרה ונשמר בה גם קובץ תוצאות הבדיקה. אפשר להוסיף קבצים נוספים.'
        : 'תיקיית HERPROOF נוצרה. אפשר להוסיף אליה קבצים.');
    } catch (error) {
      if (error.name !== 'AbortError') {
        setArchiveStatus('לא הצלחנו ליצור את התיקייה. אפשר לנסות שוב או לבחור קבצים להורדת קובץ ZIP.');
      }
    } finally {
      setIsSaving(false);
      setSaveProgress('');
    }
  }

  async function handleEvidenceFiles(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    const proof = proofBlob(comparison, assessment);
    if (!files.length && !proof) return;

    setIsSaving(true);
    try {
      if (selectedDirectory) {
        for (const [index, file] of files.entries()) {
          setSaveProgress(`שומרת קובץ ${index + 1} מתוך ${files.length}…`);
          await writeFile(selectedDirectory, file);
        }
        setArchiveStatus(`${files.length === 1 ? 'הקובץ נשמר' : `${files.length} הקבצים נשמרו`} בתיקיית HERPROOF.`);
      } else {
        const blob = await makeArchive(files, proof);
        saveBlob(blob, 'HERPROOF.zip');
        setArchiveStatus('קובץ HERPROOF.zip ירד למכשיר.');
      }
    } catch {
      setArchiveStatus('לא הצלחנו לשמור את הקבצים. אפשר לנסות שוב.');
    } finally {
      setIsSaving(false);
      setSaveProgress('');
    }
  }

  function onToggleOption(id) {
    setOpenOption((current) => current === id ? null : id);
  }

  function renderPanel(id) {
    if (id === 'urgent') return (
      <div className="next-steps-copy">
        <p>אם יש סכנה מיידית שמישהי או מישהו ייפגעו, התקשרי למשטרה ב־100. במקרה רפואי דחוף, התקשרי למד״א ב־101.</p>
        <p className="next-steps-mobile-calls">
          <a href="tel:100">התקשרות למשטרה — 100</a>
          <a href="tel:101">התקשרות למד״א — 101</a>
        </p>
        <p className="next-steps-desktop-calls">משטרה: 100 · מד״א: 101</p>
      </div>
    );

    if (id === 'evidence') return (
      <div className="next-steps-copy">
        <p>אפשר לאסוף חומרים שעשויים לעזור בהמשך, כמו צילומי מסך, הודעות, קישורים וקבצים קשורים. כדאי לשמור את התיעוד במקום פרטי ולשתף אותו רק עם אדם שסומכים עליו או עם גורם מתאים.</p>
        <p>בדפדפנים שתומכים בבחירת תיקייה, ייפתח חלון לבחירת מיקום. אחרי הבחירה והאישור תיווצר שם תיקייה בשם HERPROOF. אם קיים קובץ מתוצאות הבדיקה הקודמת, הוא ייכלל בתיקייה. בדפדפנים אחרים אפשר לבחור קבצים והם יישמרו יחד בקובץ ZIP בשם HERPROOF. הקבצים נשמרים במכשיר ולא מועלים לשרת של HerProof.</p>
        <button className="btn-primary next-steps-action" type="button" onClick={createEvidenceFolder} disabled={isSaving}>
          {isSaving ? 'שומרת…' : 'HerProof'}
        </button>
        {selectedDirectory && <button className="btn-secondary next-steps-action" type="button" onClick={() => evidenceInputRef.current?.click()}>הוספת קבצים לתיקייה</button>}
        {(saveProgress || archiveStatus) && <p className="next-steps-status" role="status">{saveProgress || archiveStatus}</p>}
        <input ref={evidenceInputRef} className="next-steps-file-input" type="file" multiple onChange={handleEvidenceFiles} />
        <input ref={fallbackInputRef} className="next-steps-file-input" type="file" multiple onChange={handleEvidenceFiles} />
      </div>
    );

    if (id === 'trusted') return (
      <div className="next-steps-copy">
        <p>לא צריך להתמודד עם זה לבד. אפשר לפנות לאדם קרוב, לחברה בוגרת, לקרובת משפחה, ליועצת, למורה או למישהו אחר שסומכים עליו. אין צורך לספר הכול בבת אחת — אפשר להתחיל מלבקש שיקשיבו ויהיו לצדך.</p>
        <blockquote className="next-steps-message">היי, רציתי לשתף אותך במשהו אישי שקרה לי ברשת ומדאיג אותי. לא פשוט לי לדבר על זה, ואני עדיין לא יודעת מה לעשות. חשוב לי לא להתמודד עם זה לבד. אפשר לדבר בפרטיות? אני צריכה עזרה לחשוב על מה לעשות עכשיו. אולי אצטרך גם עזרה בשמירת תיעוד או בפנייה למקום המתאים.</blockquote>
        <button className="btn-secondary next-steps-action" type="button" onClick={copyShareText}>
          העתקת הנוסח
        </button>
        {copyStatus && <p className="next-steps-status" role="status">{copyStatus}</p>}
      </div>
    );

    if (id === 'platforms') return (
      <div className="next-steps-copy">
        <p>אפשר לדווח על תוכן או הודעה מתוך הפלטפורמה שבה הם מופיעים. בחרי את הפלטפורמה המתאימה. אם הקישור לא פותח את מסך הדיווח עצמו, ההסבר יראה איך להגיע אליו מתוך האפליקציה. הדיווח מועבר לפלטפורמה לבדיקה; HerProof לא שולח אותו ולא מבטיח שהתוכן יוסר.</p>
        <p className="next-steps-external-note">לפני פתיחת קישור חיצוני תופיע בקשת אישור. HerProof לא יעביר לפלטפורמה מידע מהאתר.</p>
        <div className="platform-list">
          {platformLinks.map((platform) => (
            <article className="platform-row" key={platform.id}>
              <div className={`platform-mark platform-mark--${platform.id}`}><PlatformMark id={platform.id} /></div>
              <div className="platform-row__content">
                <h4 dir="ltr">{platform.name}</h4>
                {platform.id === 'instagram' && <><button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.instagram)}>פתיחת עמוד העזרה לדיווח</button><p>מתוך האפליקציה: פותחים את התוכן או הפרופיל, לוחצים על תפריט האפשרויות ובוחרים „דיווח”.</p></>}
                {platform.id === 'facebook' && <><button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.facebook)}>פתיחת הנחיות הדיווח של Meta</button><p>מתוך Facebook: פותחים את התוכן, לוחצים על תפריט האפשרויות, בוחרים „דיווח” וממשיכים לפי הסיבה המתאימה. הטופס הייעודי המורחב מוגבל לתושבות ותושבי ארה״ב.</p></>}
                {platform.id === 'whatsapp' && <><button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.whatsappExport)}>איך שומרים או מייצאים שיחה</button><p>ב־WhatsApp Web פותחים את השיחה, בוחרים „אפשרויות נוספות” ואז „ייצוא שיחה”. ההורדה היא ZIP ללא מדיה. בטלפון אפשר לבחור ייצוא עם או בלי מדיה, לפי האפשרויות שמופיעות במכשיר.</p><button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.whatsappReport)}>איך מדווחים או חוסמים איש קשר</button><p>פותחים את השיחה, לוחצים על שם איש הקשר או הקבוצה ובוחרים „דיווח”. אפשר לבחור גם חסימה. בדיווח WhatsApp עשויה לקבל עד חמש הודעות אחרונות.</p></>}
                {platform.id === 'tiktok' && <><button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.tiktok)}>פתיחת עמוד התמיכה ובחירת סוג דיווח</button><p>אפשר לדווח מתוך פוסט: פותחים אותו, לוחצים על „שיתוף” או לחיצה ממושכת, בוחרים „דיווח” וממשיכים לפי האפשרויות.</p></>}
                {platform.id === 'telegram' && <><button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.telegram)}>איך מדווחים על הודעה</button><p>באנדרואיד מקישים על ההודעה; באייפון לוחצים עליה לחיצה ממושכת; במחשב לוחצים עליה עם הכפתור הימני. בוחרים „דיווח” וממשיכים לפי הסיבה המתאימה. עמוד העזרה כולל גם מידע על דיווחים הקשורים לתמונות אינטימיות.</p></>}
              </div>
            </article>
          ))}
        </div>
      </div>
    );

    if (id === 'support') return (
      <div className="next-steps-copy">
        <p>אפשר לבחור את דרך הפנייה שמתאימה למצב:</p>
        <ul className="next-steps-list">
          <li><b>מוקד 105 — פגיעה ברשת בקטינים ובני נוער.</b> אפשר לפנות למוקד בכל שעות היממה בטלפון 105, ב־WhatsApp במספר 052-1210105 או דרך <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.form105)}>טופס הפנייה המקוון</button>.</li>
          <li><b>ער״ן — תמיכה רגשית.</b> <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.eran)}>אפשרויות הפנייה לער״ן</button>, כולל טלפון 1201, צ׳אט, WhatsApp, מייל ו־SMS. השירות המקוון ניתן ללא עלות; שעות הפעילות משתנות לפי ערוץ הפנייה. ער״ן אינו תחליף למענה חירום.</li>
        </ul>
      </div>
    );

    if (id === 'tools') return (
      <div className="next-steps-copy">
        <p>StopNCII ו־Take It Down הם כלים חינמיים שעשויים לסייע לצמצם שיתוף של תמונות וסרטונים אינטימיים בפלטפורמות משתתפות. נוצרת בהם טביעת אצבע דיגיטלית במכשיר, בלי לשלוח את התמונה עצמה. הכלים לא מכסים את כל האינטרנט ולא מבטיחים הסרה מכל מקום.</p>
        <ul className="next-steps-list">
          <li><b>Take It Down</b> מיועד לתמונה או לסרטון אינטימיים שצולמו כשהמצולמת הייתה מתחת לגיל 18. <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.takeItDown)}>כניסה ל־Take It Down</button></li>
          <li><b>StopNCII</b> מיועד למי שהייתה בת 18 ומעלה בזמן הצילום וכיום היא בגירה, ועומדת בתנאי השירות. <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.stopNcii)}>כניסה ל־StopNCII</button></li>
        </ul>
        <p>השימוש בשני הכלים חינמי. ייתכנו עלויות רגילות של חיבור לאינטרנט או שימוש סלולרי.</p>
      </div>
    );

    return (
      <div className="next-steps-copy">
        <p>זה בסדר אם עדיין לא ברור לך מה הצעד המתאים. אפשר לבחור אחד מהדברים הבאים או לפתוח כל הסבר אחר שמרגיש מתאים. את לא צריכה להחליט הכול עכשיו.</p>
        <div className="next-steps-shortcuts"><button className="btn-secondary" type="button" onClick={() => onToggleOption('evidence')}>לשמור תיעוד</button><button className="btn-secondary" type="button" onClick={() => onToggleOption('trusted')}>לספר למישהי או למישהו</button><button className="btn-secondary" type="button" onClick={() => onToggleOption('platforms')}>לדווח בפלטפורמה</button></div>
      </div>
    );
  }

  return (
    <section className="band next-steps" aria-labelledby="next-steps-title">
      <h2 id="next-steps-title">מה אפשר לעשות עכשיו?</h2>
      <p className="next-steps-intro"><strong>זה לא באשמתך, ואת לא לבד.</strong> כאן יש כמה אפשרויות שיכולות לעזור. את לא חייבת לעשות הכול — אפשר לבחור צעד אחד, להתקדם בקצב שלך ולחזור לכאן בכל זמן.</p>
      <div className="next-steps-options">
        {options.map((option) => {
          const isOpen = openOption === option.id;
          return (
            <section className={`next-steps-option${isOpen ? ' is-open' : ''}`} key={option.id}>
              <h3 className="next-steps-option__heading" ref={(element) => { if (element) headingRefs.current.set(option.id, element); else headingRefs.current.delete(option.id); }}>
                <button type="button" aria-expanded={isOpen} aria-controls={`next-steps-panel-${option.id}`} onClick={() => onToggleOption(option.id)}>
                  <span>{option.title}</span><span className="next-steps-chevron" aria-hidden="true">{isOpen ? '−' : '+'}</span>
                </button>
              </h3>
              <div id={`next-steps-panel-${option.id}`} className="next-steps-panel" hidden={!isOpen}>{renderPanel(option.id)}</div>
            </section>
          );
        })}
      </div>
      <div className="next-steps-save no-print">
        <p>רוצה לחזור להנחיות אחר כך? אפשר להוריד אותן ולשמור במכשיר.</p>
        <button type="button" className="btn-secondary" onClick={downloadInstructions}>הורדת ההנחיות</button>
        <label htmlFor="next-steps-email">כתובת מייל</label>
        <input id="next-steps-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" dir="ltr" />
        <button type="button" className="btn-primary" disabled>שליחת מייל</button>
        <small>אפשרות שליחת המייל תתווסף בהמשך.</small>
      </div>
      {pendingLink && (
        <div className="next-steps-confirm-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPendingLink(null); }}>
          <section className="next-steps-confirm" role="dialog" aria-modal="true" aria-labelledby="external-link-title">
            <h3 id="external-link-title">פתיחת קישור חיצוני</h3>
            <p>הקישור יפתח אתר או אפליקציה חיצוניים. HerProof לא ישלח דיווח ולא יעביר מידע. להמשיך?</p>
            <p className="next-steps-confirm__link">{pendingLink.label}</p>
            <div className="next-steps-confirm-actions">
              <button className="btn-secondary" type="button" onClick={() => setPendingLink(null)}>ביטול</button>
              <button className="btn-primary" type="button" onClick={confirmExternalLink}>המשך</button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
