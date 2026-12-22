import { useEffect, useRef, useState } from 'react';
import { createEvidenceZip } from '../lib/evidence.js';
import guidePdfUrl from '../assets/HerProof-guide.pdf?url';

const options = [
  { id: 'evidence', title: 'לשמור תיעוד' },
  { id: 'trusted', title: 'לספר לאדם שסומכים עליו' },
  { id: 'platforms', title: 'לדווח בפלטפורמה' },
  { id: 'support', title: 'לפנות למוקד או לקבל תמיכה' },
  { id: 'tools', title: 'כלים להגנה על התמונות' },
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

function downloadInstructions() {
  const link = document.createElement('a');
  link.href = guidePdfUrl;
  link.download = 'HerProof-הנחיות.pdf';
  document.body.append(link);
  link.click();
  link.remove();
}

export default function NextSteps({ reportFile }) {
  const [openOption, setOpenOption] = useState(null);
  const [pendingLink, setPendingLink] = useState(null);
  const [copyStatus, setCopyStatus] = useState('');
  const [isSavingEvidence, setIsSavingEvidence] = useState(false);
  const [evidenceStatus, setEvidenceStatus] = useState('');
  const headingRefs = useRef(new Map());

  useEffect(() => {
    if (!openOption) return;
    const heading = headingRefs.current.get(openOption);
    if (!heading) return;
    requestAnimationFrame(() => {
      const topBarHeight = document.querySelector('.topbar')?.getBoundingClientRect().height || 0;
      const headingTop = heading.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: Math.max(0, headingTop - topBarHeight - 8), behavior: 'smooth' });
    });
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

  async function downloadEvidenceFolder() {
    setIsSavingEvidence(true);
    setEvidenceStatus('מכינה את התיקייה להורדה…');
    try {
      const archive = await createEvidenceZip(reportFile);
      saveBlob(archive, 'HerProof.zip');
      setEvidenceStatus('הקובץ ירד. אחרי חילוץ ה־ZIP תופיע תיקייה רגילה בשם HerProof.');
    } catch {
      setEvidenceStatus('לא הצלחנו להכין את התיקייה להורדה. אפשר לנסות שוב.');
    } finally {
      setIsSavingEvidence(false);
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

  function onToggleOption(id) {
    setOpenOption((current) => current === id ? null : id);
  }

  function renderPanel(id) {
    if (id === 'evidence') return (
      <div className="next-steps-copy">
        <p>אפשר לאסוף חומרים שעשויים לעזור בהמשך, כמו צילומי מסך, הודעות, קישורים וקבצים קשורים. כדאי לשמור את התיעוד במקום פרטי ולשתף אותו רק עם אדם שסומכים עליו או עם גורם מתאים.</p>
        <p>אפשר להוריד תיקייה מסודרת בשם HerProof ולרכז בה את כל הקבצים שקשורים לאירוע. ההורדה היא קובץ ZIP; אחרי שמחלצים אותו מתקבלת תיקייה רגילה שאפשר לפתוח ולהוסיף אליה קבצים. הקבצים נשארים במכשיר ולא מועלים לשרת של HerProof.</p>
        <button className="btn-primary next-steps-action" type="button" onClick={downloadEvidenceFolder} disabled={isSavingEvidence}>
          {isSavingEvidence ? 'מכינה להורדה…' : 'הורדת תיקיית HerProof'}
        </button>
        {evidenceStatus && <p className="next-steps-status" role="status">{evidenceStatus}</p>}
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
                {platform.id === 'instagram' && <><button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.instagram)}>פתיחת עמוד העזרה לדיווח</button><p>מתוך האפליקציה: פותחים את התוכן או את הפרופיל, פותחים את תפריט האפשרויות ובוחרים באפשרות הדיווח.</p></>}
                {platform.id === 'facebook' && <><button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.facebook)}>פתיחת הנחיות הדיווח של Meta</button><p>פותחים את התוכן ב־Facebook, פותחים את תפריט האפשרויות ובוחרים באפשרות הדיווח. לאחר מכן בוחרים את הסיבה המתאימה וממשיכים לפי ההנחיות. הטופס הייעודי המורחב מוגבל לתושבות ותושבי ארה״ב.</p></>}
                {platform.id === 'whatsapp' && <><button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.whatsappExport)}>הוראות WhatsApp לשמירת שיחה</button><p><b>ב־Android:</b> פותחים את השיחה, לוחצים על תפריט שלוש הנקודות, בוחרים באפשרויות נוספות ואז בייצוא שיחה. <b>ב־iPhone:</b> פותחים את פרטי איש הקשר או הקבוצה ובוחרים בייצוא שיחה. כשנשאלים, בוחרים אם לצרף מדיה. האפשרויות עשויות להשתנות בין מכשירים; לאחר הייצוא שומרים את הקובץ במקום פרטי.</p><button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.whatsappReport)}>איך מדווחים או חוסמים איש קשר</button><p>פותחים את השיחה, לוחצים על שם איש הקשר או הקבוצה ובוחרים באפשרות הדיווח. אפשר לבחור גם חסימה. בדיווח WhatsApp עשויה לקבל עד חמש הודעות אחרונות.</p></>}
                {platform.id === 'tiktok' && <><button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.tiktok)}>פתיחת עמוד התמיכה ובחירת סוג דיווח</button><p>אפשר לדווח מתוך פוסט: פותחים אותו, פותחים את תפריט השיתוף או לוחצים לחיצה ממושכת, בוחרים באפשרות הדיווח וממשיכים לפי ההנחיות.</p></>}
                {platform.id === 'telegram' && <p><b>הדיווח מתבצע מתוך Telegram:</b> באנדרואיד מקישים על ההודעה, באייפון לוחצים עליה לחיצה ממושכת, ובמחשב לוחצים עליה עם הכפתור הימני. בוחרים באפשרות הדיווח ואת הסיבה המתאימה. אין קישור חיצוני שפותח דיווח על הודעה מסוימת.</p>}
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
          <li><b>משטרה — 100.</b> אם יש סכנה מיידית שמישהי או מישהו ייפגעו, מתקשרים למשטרה.</li>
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
