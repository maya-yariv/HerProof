import { useEffect, useRef, useState } from 'react';
import { createEvidenceZip } from '../lib/evidence.js';
import guidePdfHeUrl from '../assets/HerProof-guide-he.pdf?url';
import guidePdfEnUrl from '../assets/HerProof-guide-en.pdf?url';
import guidePdfArUrl from '../assets/HerProof-guide-ar.pdf?url';
import { LANGUAGE_META, t } from '../lib/i18n.js';

const options = [
  { id: 'evidence' },
  { id: 'trusted' },
  { id: 'platforms' },
  { id: 'support' },
  { id: 'tools' },
  { id: 'unsure' },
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
  maat: {
    label: 'פתיחת אתר מאאת',
    url: 'https://projectmaat.com/',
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

const ENGLISH_EXTERNAL_URLS = {
  instagram: 'https://help.instagram.com/2922067214679225?locale=en_US',
  facebook: 'https://www.facebook.com/help/1380418588640631?locale=en_US',
  whatsappExport: 'https://faq.whatsapp.com/1180414079177245/?cms_platform=web&locale=en_US',
  whatsappReport: 'https://faq.whatsapp.com/1142481766359885/?cms_platform=web&locale=en_US',
  tiktok: 'https://support.tiktok.com/en/safety-hc/report-a-problem/report-a-video',
  form105: 'https://www.gov.il/en/pages/105online_form_new',
  eran: 'https://en.eran.org.il/our-services/',
  maat: 'https://projectmaat.com/en/',
};

const ARABIC_EXTERNAL_URLS = {
  instagram: 'https://help.instagram.com/2922067214679225?locale=ar_AR',
  facebook: 'https://www.facebook.com/help/1380418588640631?locale=ar_AR',
  whatsappExport: 'https://faq.whatsapp.com/1180414079177245/?cms_platform=android&locale=ar_AR',
  whatsappReport: 'https://faq.whatsapp.com/1142481766359885/?cms_platform=iphone&locale=ar_AR',
  tiktok: 'https://newsroom.tiktok.com/tiktok-launches-how-to-report-campaign-to-encourage-content-moderation?lang=ar',
  maat: 'https://projectmaat.com/en/',
};

const externalLinkForLocale = (locale, id) => ({
  ...externalLinks[id],
  id,
  url: locale === 'en'
    ? ENGLISH_EXTERNAL_URLS[id] || externalLinks[id].url
    : locale === 'ar'
      ? ARABIC_EXTERNAL_URLS[id] || externalLinks[id].url
      : externalLinks[id].url,
});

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

function downloadInstructions(locale) {
  const guideUrl = locale === 'en' ? guidePdfEnUrl : locale === 'ar' ? guidePdfArUrl : guidePdfHeUrl;
  const filename = locale === 'en' ? 'HerProof-guide-en.pdf' : locale === 'ar' ? 'HerProof-guide-ar.pdf' : 'HerProof-הנחיות.pdf';
  const link = document.createElement('a');
  link.href = guideUrl;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
}

function shareMessage(locale, gender) {
  if (locale === 'en') return 'Hi, I want to share something personal that happened to me online and is worrying me. It is hard to talk about, and I am not sure what to do. Could we talk privately? I may also need help keeping a record or contacting the right service.';
  if (locale === 'ar') return gender === 'male'
    ? 'مرحبا، بدي أحكيلك عن شغلة شخصية صارت معي عالإنترنت ومقلقتني. مش سهل عليّ أحكي عنها، ولسه مش عارف شو أعمل. ممكن نحكي على انفراد؟ يمكن أحتاج مساعدتك بالاحتفاظ بالتفاصيل أو بالتواصل مع الجهة المناسبة.'
    : 'مرحبا، بدي أحكيلك عن شغلة شخصية صارت معي عالإنترنت ومقلقتني. مش سهل عليّ أحكي عنها، ولسه مش عارفة شو أعمل. ممكن نحكي على انفراد؟ يمكن أحتاج مساعدتك بالاحتفاظ بالتفاصيل أو بالتواصل مع الجهة المناسبة.';
  return gender === 'male'
    ? 'היי, רציתי לשתף אותך במשהו אישי שקרה לי ברשת ומדאיג אותי. לא פשוט לי לדבר על זה, ואני עדיין לא יודע מה לעשות. חשוב לי לא להתמודד עם זה לבד. אפשר לדבר בפרטיות? אני צריך עזרה לחשוב על מה לעשות עכשיו. אולי אצטרך גם עזרה בשמירת תיעוד או בפנייה למקום המתאים.'
    : 'היי, רציתי לשתף אותך במשהו אישי שקרה לי ברשת ומדאיג אותי. לא פשוט לי לדבר על זה, ואני עדיין לא יודעת מה לעשות. חשוב לי לא להתמודד עם זה לבד. אפשר לדבר בפרטיות? אני צריכה עזרה לחשוב על מה לעשות עכשיו. אולי אצטרך גם עזרה בשמירת תיעוד או בפנייה למקום המתאים.';
}

export default function NextSteps({ locale = 'he', gender = 'female', reportFile }) {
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
    const text = shareMessage(locale, gender);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('Clipboard unavailable');
      }
      setCopyStatus(t(locale, 'copied'));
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
        setCopyStatus(t(locale, 'copied'));
      } catch {
        setCopyStatus(t(locale, 'copyFailed'));
      }
    }
  }

  async function downloadEvidenceFolder() {
    setIsSavingEvidence(true);
    setEvidenceStatus(t(locale, 'preparingEvidence'));
    try {
      const archive = await createEvidenceZip(reportFile);
      saveBlob(archive, 'HerProof.zip');
      setEvidenceStatus(t(locale, 'evidenceReady'));
    } catch {
      setEvidenceStatus(t(locale, 'evidenceFailed'));
    } finally {
      setIsSavingEvidence(false);
    }
  }

  function askToOpen(link) {
    if (locale === 'he') {
      setPendingLink(link);
      return;
    }
    const key = link.id || Object.keys(externalLinks).find((id) => externalLinks[id] === link);
    const labels = locale === 'en' ? {
      instagram: 'Instagram reporting help', facebook: 'Meta reporting guidance', whatsappExport: 'WhatsApp chat export instructions', whatsappReport: 'WhatsApp report and block instructions', tiktok: 'TikTok support and reporting', form105: 'Israel hotline 105 online contact form', eran: 'ERAN support options', stopNcii: 'StopNCII', takeItDown: 'Take It Down',
    } : {
      instagram: 'إرشادات الإبلاغ في Instagram', facebook: 'إرشادات الإبلاغ في Facebook', whatsappExport: 'تعليمات تصدير محادثة WhatsApp', whatsappReport: 'تعليمات الإبلاغ والحظر في WhatsApp', tiktok: 'شرح الإبلاغ في TikTok', form105: 'نموذج التواصل الإلكتروني مع خط 105', eran: 'خيارات الدعم لدى ERAN', stopNcii: 'StopNCII', takeItDown: 'Take It Down',
    };
    const label = key === 'maat'
      ? locale === 'ar' ? 'موقع Ma’at باللغة الإنجليزية' : labels[key]
      : labels[key] || link.label;
    setPendingLink({ ...link, label });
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
    if (locale !== 'he') {
      const copy = locale === 'en' ? {
 evidence:['Save useful material such as screenshots, messages, links, and related files. Keep it private and share it only with someone you trust or an appropriate professional.','Download the HerProof evidence folder','Preparing your folder…','The ZIP file is ready. Extract it to find a HerProof folder. Files stay on your device.'],
 trusted:['You do not have to handle this alone. Contact a trusted adult, friend, relative, counselor, or teacher. You can start by asking them to listen and stay with you.','Hi, I want to share something personal that happened to me online and is worrying me. It is hard to talk about. Could we talk privately? I may need help keeping a record or contacting the right service.','Copy this message'],
 platforms:['You can report content or messages directly in the app where they appear. Follow the steps below or open the platform’s official instructions. HerProof does not submit reports or guarantee removal.','Before opening an external link, HerProof will ask you to confirm. The destination may use a different language.'],
 support:['Choose the support route that fits your situation:','You can call 105 any time, day or night, or use the online contact form.','online contact form','ERAN’s 1201 phone hotline is in Hebrew. ERAN also offers online support by chat, WhatsApp, and SMS; available hours vary by channel. ERAN is not an emergency service.','ERAN support options','If someone is in immediate danger in Israel, call the police at 100.','Ma’at investigates online sexual abuse and helps people build an evidence file and take next steps.'],
 tools:['Take It Down is for intimate images or videos made when the person was under 18. StopNCII is for adults who were 18 or older when the image was made. Neither can guarantee removal everywhere.','Open Take It Down','Open StopNCII'],
 unsure:['It is okay if you are not sure what to do next. Choose one option or open an explanation that feels right. You do not have to decide everything now.','Keep a record','Talk to someone you trust','Report on a platform'],copySuccess:'Message copied.',copyError:'Could not copy. Select and copy the message manually.',evidenceError:'Could not prepare the folder. Please try again.',
} : {
 evidence:['احتفظي بمواد قد تساعد لاحقًا، مثل لقطات الشاشة والرسائل والروابط والملفات ذات الصلة. احفظيها في مكان خاص وشاركيها مع شخص تثقين به أو جهة مناسبة فقط.','تنزيل مجلد توثيق HerProof','جارٍ إعداد المجلد…','ملف ZIP جاهز. فكّي ضغطه للعثور على مجلد HerProof. تبقى الملفات على جهازك.'],
 trusted:['لستِ مضطرة لمواجهة الأمر وحدك. يمكنك التحدث إلى شخص بالغ تثقين به أو صديقة أو قريبة أو مستشارة أو معلمة. ابدئي بطلب الاستماع والبقاء إلى جانبك.','مرحبًا، أود إخبارك بأمر شخصي حدث لي عبر الإنترنت ويسبب لي القلق. يصعب عليّ الحديث عنه. هل يمكننا التحدث على انفراد؟ قد أحتاج إلى مساعدة في حفظ التوثيق أو التواصل مع الجهة المناسبة.','نسخ هذه الرسالة'],
 platforms:['يمكن الإبلاغ عن المحتوى أو الرسائل من داخل المنصة التي تظهر فيها. اختاري منصة لفتح صفحة المساعدة الرسمية. لا يرسل HerProof البلاغ ولا يضمن إزالة المحتوى.','روابط المساعدة تفتح صفحات باللغة العربية عندما تكون متاحة؛ وقد تختلف لغة بعض العناصر داخل الصفحة.'],
 support:['اختاري نوع المساعدة المناسب. في إسرائيل، يتعامل خط 105 مع الأذى عبر الإنترنت للأطفال واليافعين. يقدّم ERAN دعمًا عاطفيًا على الرقم 1201. في خطر فوري اتصلي بالشرطة 100.','التواصل مع خط 105','التواصل مع ERAN'],
 tools:['خدمة Take It Down مخصصة للصور أو المقاطع الحميمة التي أُنشئت عندما كان الشخص دون 18 عامًا. أما StopNCII فهي للبالغين الذين كانوا بعمر 18 عامًا أو أكثر وقت إنشاء الصورة. لا تضمن الخدمتان إزالة المحتوى من كل مكان.','فتح Take It Down','فتح StopNCII'],
 unsure:['لا بأس إن لم تعرفي ما الخطوة التالية. اختاري خيارًا واحدًا أو افتحي شرحًا يناسبك. ليس عليك اتخاذ كل القرارات الآن.','حفظ التوثيق','التحدث إلى شخص تثقين به','الإبلاغ على منصة'],copySuccess:'تم نسخ الرسالة.',copyError:'تعذّر النسخ. حددي الرسالة وانسخيها يدويًا.',evidenceError:'تعذّر إعداد المجلد. حاولي مرة أخرى.',
};
      const content = copy[id];
      if (id === 'evidence') return <div className="next-steps-copy"><p>{content[0]}</p><button className="btn-primary next-steps-action" type="button" onClick={downloadEvidenceFolder} disabled={isSavingEvidence}>{isSavingEvidence ? content[2] : content[1]}</button>{evidenceStatus && <p className="next-steps-status" role="status">{evidenceStatus}</p>}</div>;
      if (id === 'trusted') return <div className="next-steps-copy"><p>{content[0]}</p><blockquote className="next-steps-message">{shareMessage(locale, gender)}</blockquote><button className="btn-secondary next-steps-action" type="button" onClick={copyShareText}>{content[2]}</button>{copyStatus && <p className="next-steps-status" role="status">{copyStatus}</p>}</div>;
      if (id === 'platforms' && locale === 'ar') return (
        <div className="next-steps-copy">
          <p>إذا صادفتِ محتوى أو رسالة مزعجة، يمكنك الإبلاغ عنها من داخل التطبيق نفسه. اتبعي الخطوات هنا أو افتحي شرح المنصة الرسمي. HerProof لا يرسل البلاغ ولا يضمن إزالة المحتوى.</p>
          <p className="next-steps-external-note">{content[1]}</p>
          <div className="platform-list">
            {platformLinks.map((platform) => (
              <article className="platform-row" key={platform.id}>
                <div className={`platform-mark platform-mark--${platform.id}`}><PlatformMark id={platform.id} /></div>
                <div className="platform-row__content">
                  <h4 dir="ltr">{platform.name}</h4>
                  {platform.id === 'instagram' && <>
                    <p>افتحي المنشور أو التعليق أو الملف الشخصي، واضغطي على قائمة الخيارات ⋯ ثم اختاري «إبلاغ» وحددي السبب المناسب واتبعي التعليمات.</p>
                    <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinkForLocale(locale, 'instagram'))}>شرح الإبلاغ في Instagram بالعربية</button>
                  </>}
                  {platform.id === 'facebook' && <>
                    <p>افتحي المنشور أو الملف الشخصي واضغطي على قائمة الخيارات ⋯. اختاري «الإبلاغ عن منشور» أو «الإبلاغ عن ملف شخصي»، ثم حددي السبب واتبعي الخطوات.</p>
                    <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinkForLocale(locale, 'facebook'))}>شرح الإبلاغ في Facebook بالعربية</button>
                  </>}
                  {platform.id === 'whatsapp' && <>
                    <p><b>تصدير محادثة:</b> افتحي المحادثة الفردية أو الجماعية. على Android اضغطي ⋮ ثم «المزيد» وبعدها «تصدير الدردشة». على iPhone افتحي معلومات جهة الاتصال أو المجموعة واختاري «تصدير الدردشة». اختاري إن كنتِ تريدين إرفاق الوسائط، ثم احفظي الملف أو أرسليه إلى مكان خاص.</p>
                    <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinkForLocale(locale, 'whatsappExport'))}>شرح تصدير المحادثة في WhatsApp بالعربية</button>
                    <p><b>الإبلاغ عن جهة اتصال:</b> افتحي المحادثة واضغطي على اسم جهة الاتصال، ثم مرّري إلى أسفل واختاري «إبلاغ». يمكنك اختيار حظرها أيضًا. عند الإبلاغ، قد يستلم WhatsApp آخر خمس رسائل. للإبلاغ عن مجموعة، افتحي معلومات المجموعة واختاري «الإبلاغ عن المجموعة».</p>
                    <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinkForLocale(locale, 'whatsappReport'))}>شرح الإبلاغ والحظر في WhatsApp بالعربية</button>
                  </>}
                  {platform.id === 'tiktok' && <>
                    <p>افتحي الفيديو، واضغطي على «مشاركة» أو اضغطي مطولًا على الفيديو. اختاري «إبلاغ»، ثم حددي السبب واضغطي «إرسال».</p>
                    <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinkForLocale(locale, 'tiktok'))}>شرح الإبلاغ عن فيديو في TikTok بالعربية</button>
                  </>}
                  {platform.id === 'telegram' && <>
                    <p>يتم الإبلاغ من داخل Telegram: على Android اضغطي على الرسالة، وعلى iPhone اضغطي عليها مطولًا. على الكمبيوتر أو الويب اضغطي عليها بزر الفأرة الأيمن، ثم اختاري «إبلاغ» وحددي السبب.</p>
                  </>}
                </div>
              </article>
            ))}
          </div>
        </div>
      );
      if (id === 'platforms') return (
        <div className="next-steps-copy">
          <p>{content[0]}</p>
          <p className="next-steps-external-note">{content[1]}</p>
          <div className="platform-list">
            {platformLinks.map((platform) => (
              <article className="platform-row" key={platform.id}>
                <div className={`platform-mark platform-mark--${platform.id}`}><PlatformMark id={platform.id} /></div>
                <div className="platform-row__content">
                  <h4 dir="ltr">{platform.name}</h4>
                  {platform.id === 'instagram' && <>
                    <p>Open the post, comment, or profile. Tap or click the three-dot menu, select <b>Report</b>, choose the reason that best fits, and follow the prompts.</p>
                    <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinkForLocale(locale, 'instagram'))}>Instagram reporting instructions</button>
                  </>}
                  {platform.id === 'facebook' && <>
                    <p>Open the post or profile and select its three-dot menu. Choose <b>Report post</b> or <b>Report profile</b>, select the reason, then follow the on-screen steps. To report a comment, press and hold it and choose <b>Report comment</b>.</p>
                    <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinkForLocale(locale, 'facebook'))}>Facebook reporting instructions</button>
                  </>}
                  {platform.id === 'whatsapp' && <>
                    <p><b>Export a chat:</b> Open the individual or group chat. On Android, tap ⋮, then <b>More</b> &gt; <b>Export chat</b>. On iPhone, open the chat, tap the contact or group name, then <b>Export Chat</b>. Choose whether to include media and save or share the exported file somewhere private. WhatsApp Web exports a ZIP without media.</p>
                    <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinkForLocale(locale, 'whatsappExport'))}>WhatsApp chat export instructions</button>
                    <p><b>Report a contact:</b> Open the chat and tap the contact’s name or open the chat menu. Choose <b>Report</b>; you may also choose to block the contact. When you report someone, WhatsApp may receive up to five of their latest messages. For a group, open Group info and choose <b>Report group</b>.</p>
                    <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinkForLocale(locale, 'whatsappReport'))}>WhatsApp reporting instructions</button>
                  </>}
                  {platform.id === 'tiktok' && <>
                    <p>Open the video you want to report. Tap <b>Share</b>, or press and hold the video, then tap <b>Report</b>. Choose a reason and follow the steps to submit the report.</p>
                    <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinkForLocale(locale, 'tiktok'))}>TikTok video reporting instructions</button>
                  </>}
                  {platform.id === 'telegram' && <p><b>Report in Telegram:</b> On Android, tap the message. On iPhone, press and hold it. On Desktop or Web, right-click it. Choose <b>Report</b>, select the reason, and add a comment if needed.</p>}
                </div>
              </article>
            ))}
          </div>
        </div>
      );
      if (id === 'support' && locale === 'ar') return (
        <div className="next-steps-copy support-panel">
          <p>اختاري جهة المساعدة التي تناسب وضعك:</p>
          <ul className="next-steps-list">
            <li><b>خط 105 — الأذى عبر الإنترنت للأطفال واليافعين.</b> يمكنك الاتصال على 105 على مدار الساعة أو استخدام <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinkForLocale(locale, 'form105'))}>نموذج التواصل الإلكتروني</button>.</li>
            <li><b>ERAN — دعم عاطفي.</b> يمكنك الاتصال على 1201. تتوفر أيضًا قنوات دعم عبر الإنترنت، وتختلف ساعات العمل حسب القناة. <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinkForLocale(locale, 'eran'))}>خيارات التواصل مع ERAN</button>.</li>
            <li><b>الشرطة — 100.</b> إذا كان هناك خطر فوري على أي شخص، اتصلي بالشرطة.</li>
            <li><b>Ma’at — التحقيق والمرافقة في حالات الاعتداء الجنسي عبر الإنترنت.</b> يساعد فريق Ma’at في التحقيق وجمع الأدلة ومتابعة الخطوات التالية. <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinkForLocale(locale, 'maat'))}>زيارة موقع Ma’at (بالإنجليزية)</button>.</li>
          </ul>
        </div>
      );
      if (id === 'support') return (
        <div className="next-steps-copy support-panel">
          <p>{content[0]}</p>
          <ul className="next-steps-list">
            <li><b>Hotline 105 — online harm involving children and teens.</b> {content[1]} <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinkForLocale(locale, 'form105'))}>{content[2]}</button>.</li>
            <li><b>ERAN — emotional support.</b> {content[3]} <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinkForLocale(locale, 'eran'))}>{content[4]}</button>.</li>
            <li><b>Emergency services.</b> {content[5]}</li>
            <li><b>Ma’at — online sexual abuse investigation and support.</b> {content[6]} <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinkForLocale(locale, 'maat'))}>Open the Ma’at website</button></li>
          </ul>
        </div>
      );
      if (id === 'tools') return <div className="next-steps-copy"><p>{content[0]}</p><ul className="next-steps-list"><li><button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.takeItDown)}>{content[1]}</button></li><li><button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.stopNcii)}>{content[2]}</button></li></ul></div>;
      return <div className="next-steps-copy"><p>{content[0]}</p><div className="next-steps-shortcuts"><button className="btn-secondary" type="button" onClick={() => onToggleOption('evidence')}>{content[1]}</button><button className="btn-secondary" type="button" onClick={() => onToggleOption('trusted')}>{content[2]}</button><button className="btn-secondary" type="button" onClick={() => onToggleOption('platforms')}>{content[3]}</button></div></div>;
    }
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
          <li><b>מאאת — חקירת פגיעות מיניות ברשת וליווי בתהליך.</b> <button className="next-steps-link" type="button" onClick={() => askToOpen(externalLinks.maat)}>כניסה לאתר מאאת</button>.</li>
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
    <section className="band next-steps" aria-labelledby="next-steps-title" dir={LANGUAGE_META[locale].dir}>
      <h2 id="next-steps-title">{t(locale, 'nextTitle')}</h2>
      <p className="next-steps-intro"><strong>{locale === 'en' ? 'This isn’t your fault, and you’re not alone.' : locale === 'ar' ? 'ما حدث ليس ذنبك، والدعم متاح.' : 'זה לא באשמתך, ואת לא לבד.'}</strong> {locale === 'en' ? 'Here are a few options that may help. You don’t have to do everything now—choose one step and move at your own pace.' : locale === 'ar' ? 'تتضمن الخيارات التالية خطوات قد تساعد. يمكن اختيار خطوة واحدة والتقدم بالوتيرة المناسبة.' : 'כאן יש כמה אפשרויות שיכולות לעזור. את לא חייבת לעשות הכול — אפשר לבחור צעד אחד, להתקדם בקצב שלך ולחזור לכאן בכל זמן.'}</p>
      <div className="next-steps-options">
        {options.map((option) => {
          const isOpen = openOption === option.id;
          return (
            <section className={`next-steps-option${isOpen ? ' is-open' : ''}`} key={option.id}>
              <h3 className="next-steps-option__heading" ref={(element) => { if (element) headingRefs.current.set(option.id, element); else headingRefs.current.delete(option.id); }}>
                <button type="button" aria-expanded={isOpen} aria-controls={`next-steps-panel-${option.id}`} onClick={() => onToggleOption(option.id)}>
                  <span>{t(locale, option.id === 'platforms' ? 'report' : option.id)}</span><span className="next-steps-chevron" aria-hidden="true">{isOpen ? '−' : '+'}</span>
                </button>
              </h3>
              <div id={`next-steps-panel-${option.id}`} className="next-steps-panel" hidden={!isOpen}>{renderPanel(option.id)}</div>
            </section>
          );
        })}
      </div>
      <div className="next-steps-save no-print">
        <p>{locale === 'en' ? 'Want to come back to this guide later? Download it and save it on your device.' : locale === 'ar' ? 'للاحتفاظ بالدليل والعودة إليه لاحقًا، يمكن تنزيله وحفظه على الجهاز.' : 'רוצה לחזור להנחיות אחר כך? אפשר להוריד אותן ולשמור במכשיר.'}</p>
        <button type="button" className="btn-secondary" onClick={() => downloadInstructions(locale)}>{t(locale, 'downloadGuide')}</button>
      </div>
      {pendingLink && (
        <div className="next-steps-confirm-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPendingLink(null); }}>
          <section className="next-steps-confirm" role="dialog" aria-modal="true" aria-labelledby="external-link-title">
            <h3 id="external-link-title">{t(locale, 'openExternal')}</h3>
            <p>{t(locale, 'externalLinkWarning')}</p>
            <p className="next-steps-confirm__link">{pendingLink.label}</p>
            <div className="next-steps-confirm-actions">
              <button className="btn-secondary" type="button" onClick={() => setPendingLink(null)}>{t(locale, 'cancel')}</button>
              <button className="btn-primary" type="button" onClick={confirmExternalLink}>{t(locale, 'proceed')}</button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
