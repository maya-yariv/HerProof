import { useRef, useState } from 'react';
import ImageDrop from './components/ImageDrop.jsx';
import ImageFolderPicker from './components/ImageFolderPicker.jsx';
import Candidates from './components/Candidates.jsx';
import Result from './components/Result.jsx';
import NextSteps from './components/NextSteps.jsx';
import { decode, thumbnail } from './lib/image.js';
import { compare, findEdits } from './lib/compare.js';
import { searchGallery } from './lib/findOriginal.js';
import { downloadElementAsPdf } from './lib/downloadPdf.js';

const initialData = {
  profile: { name: '', surname: '', gender: 'female' },
  circulated: null,
  incident: '',
  platforms: [],
  otherPlatform: '',
  support: [],
  sourceMode: '',
  original: null,
  scannedFiles: [],
  searchResult: null,
  comparisonDone: false,
  comparisonFound: false,
  comparisonData: null,
};

const platformOptions = ['WhatsApp', 'Telegram', 'TikTok', 'Instagram', 'Facebook', 'אחר'];
const supportOptions = ['רק אני', 'ההורים', 'חברים', 'בן זוג', 'מורה', 'אחר'];
const fileKey = (file) => `${file.webkitRelativePath || file.name}:${file.size}:${file.lastModified}`;
const nextPaint = () => new Promise((resolve) => requestAnimationFrame(resolve));

function Spinner({ label }) {
  return <div className="loading-state" role="status"><span className="spinner" aria-hidden="true" /><span>{label}</span></div>;
}

function WizardShell({ step, data, theme, supportName, children, onBack, onSkip }) {
  const name = supportName.trim();
  const support = data.profile.gender === 'male'
    ? `${name ? `${name} ` : ''}אתה לא לבד, אנחנו כאן איתך!`
    : `${name ? `${name} ` : ''}את לא לבד, אנחנו כאן איתך!`;
  return (
    <main className={`app theme-${theme}`} dir="rtl">
      <div className="wizard">
        <header className="wizard-header">
          <a className="brand" href="#top" aria-label="HerProof — לתחילת התהליך">HerProof</a>
          <p className="support-line">{support}</p>
          <p className="privacy-notice">הכול רץ במכשיר שלך. שום תמונה לא נשלחת לשום מקום.</p>
          <div className="step-indicator" aria-label={`שלב ${step}`}>שלב {step}</div>
        </header>
        <section className="wizard-content">{children}</section>
        <nav className="wizard-nav" aria-label="ניווט בתהליך">
          {onBack ? <button className="button secondary" type="button" onClick={onBack}>חזרה</button> : <span />}
          {onSkip ? <button className="button" type="button" onClick={onSkip}>דילוג</button> : <span />}
        </nav>
      </div>
      <p className="legal-notice">המידע והתוצאות באתר נועדו למטרות המחשה ותמיכה בלבד. אין לראות בהם חוות דעת מקצועית או משפטית</p>
    </main>
  );
}

export default function App() {
  const [screen, setScreen] = useState('welcome');
  const [history, setHistory] = useState([]);
  const [data, setData] = useState(initialData);
  const [errors, setErrors] = useState({});
  const [progress, setProgress] = useState(null);
  const [searchError, setSearchError] = useState('');
  const [pendingFiles, setPendingFiles] = useState([]);
  const [pdfState, setPdfState] = useState('idle');
  const [supportName, setSupportName] = useState('');
  const searchRun = useRef(0);
  const compareRun = useRef(0);

  const move = (next) => {
    setHistory((previous) => [...previous, screen]);
    setScreen(next);
    setErrors({});
  };
  const back = () => setHistory((previous) => {
    if (!previous.length) return previous;
    setScreen(previous[previous.length - 1]);
    return previous.slice(0, -1);
  });
  const update = (key, value) => setData((current) => ({ ...current, [key]: value }));
  const acceptImage = async (files, key) => {
    const file = files[0];
    if (!file) return;
    try {
      const image = await decode(file);
      update(key, { image, preview: thumbnail(image, 520), name: file.name });
      setErrors((current) => ({ ...current, [key]: '' }));
    } catch {
      setErrors((current) => ({ ...current, [key]: `לא הצלחנו לפתוח את התמונה. ${isMale ? 'נסה' : 'נסי'} לבחור קובץ תמונה אחר.` }));
    }
  };

  const acceptGalleryFiles = (files) => {
    setPendingFiles(files);
    setErrors((current) => ({ ...current, source: '' }));
  };

  const startSearch = async (files) => {
    const seen = new Set(data.scannedFiles.map(fileKey));
    const freshFiles = files.filter((file) => !seen.has(fileKey(file)));
    if (!freshFiles.length) {
      setSearchError('אין עוד תמונות מהבחירה הזאת שטרם הוצגו.');
      setScreen(data.searchResult?.candidates?.length ? 'candidates' : 'no-candidates');
      return;
    }

    const run = ++searchRun.current;
    update('searchResult', null);
    setSearchError('');
    setProgress({ done: 0, total: freshFiles.length });
    setHistory((previous) => [...previous, screen]);
    setScreen('searching');
    await nextPaint();
    try {
      const result = await searchGallery(data.circulated.image, freshFiles, (done, total) => {
        if (run === searchRun.current) setProgress({ done, total });
      });
      if (run !== searchRun.current) return;
      setData((current) => ({
        ...current,
        searchResult: result,
        scannedFiles: [...current.scannedFiles, ...result.candidates.map((candidate) => candidate.file)],
      }));
      setProgress(null);
      setScreen(result.candidates.length ? 'candidates' : 'no-candidates');
    } catch (error) {
      if (run !== searchRun.current) return;
      setProgress(null);
      setSearchError(`החיפוש לא הצליח: ${error.message}`);
      setScreen('search-error');
    }
  };

  const searchNextBatch = () => {
    const remaining = data.searchResult?.remainingFiles ?? [];
    if (remaining.length) startSearch(remaining);
    else setSearchError('אין עוד תמונות מהבחירה הזאת שטרם הוצגו.');
  };

  const startComparison = async (original) => {
    if (!original) {
      setErrors({ original: 'צריך לבחור את התמונה המקורית לפני ההשוואה.' });
      return;
    }
    if (!data.circulated) {
      setHistory((previous) => {
        const imageStep = previous.lastIndexOf('image');
        return imageStep === -1 ? [] : previous.slice(0, imageStep);
      });
      setErrors({ circulated: 'כדי לבצע השוואה, צריך להעלות תחילה גם את התמונה שהופצה.' });
      setScreen('image');
      return;
    }
    setErrors({});
    const run = ++compareRun.current;
    update('original', original);
    update('comparisonDone', false);
    update('comparisonFound', false);
    update('comparisonData', null);
    setHistory((previous) => [...previous, screen]);
    setScreen('comparing');
    await nextPaint();
    try {
      await new Promise((resolve) => setTimeout(resolve, 80));
      if (run !== compareRun.current) return;
      const comparison = compare(original.image, data.circulated.image);
      const edits = findEdits(comparison, 40);
      if (run !== compareRun.current) return;
      update('comparisonData', { comparison, edits });
      update('comparisonFound', edits.samePercent > 0);
      update('comparisonDone', true);
      setScreen('complete');
    } catch {
      if (run === compareRun.current) {
        setHistory((previous) => [...previous, screen]);
        setScreen('comparison-error');
      }
    }
  };

  const finishWithoutComparison = () => {
    searchRun.current++;
    compareRun.current++;
    setProgress(null);
    setSearchError('');
    update('comparisonDone', false);
    update('comparisonFound', false);
    move('complete');
  };

  const saveRecommendationsPdf = async () => {
    const recommendations = document.getElementById('recommendations');
    if (!recommendations) return;

    setPdfState('saving');
    try {
      await downloadElementAsPdf(recommendations);
      setPdfState('saved');
    } catch {
      setPdfState('error');
    }
  };

  const skip = () => {
    if (screen === 'welcome') {
      update('profile', { ...data.profile, name: '', surname: '', gender: 'female' });
      setSupportName('');
      move('image');
    } else if (screen === 'image') finishWithoutComparison();
    else if (screen === 'incident') move('source');
    else if (screen === 'source') finishWithoutComparison();
    else if (['searching', 'candidates', 'no-candidates', 'search-error', 'comparing'].includes(screen)) finishWithoutComparison();
    else if (screen !== 'complete') move('complete');
  };

  const onSupportToggle = (option) => {
    const selected = data.support;
    if (option === 'רק אני') update('support', selected.includes(option) ? [] : [option]);
    else update('support', selected.includes('רק אני')
      ? [option]
      : selected.includes(option) ? selected.filter((item) => item !== option) : [...selected, option]);
  };
  const onPlatformToggle = (option) => update('platforms', data.platforms.includes(option)
    ? data.platforms.filter((item) => item !== option)
    : [...data.platforms, option]);

  const theme = data.profile.gender === 'male' ? 'male' : 'female';
  const isMale = data.profile.gender === 'male';
  const continueLabel = isMale ? 'המשך' : 'המשיכי';
  const steps = ['welcome', 'image', 'incident', 'source', 'searching', 'candidates', 'comparing', 'complete'];
  const currentStep = ['no-candidates', 'search-error'].includes(screen)
    ? 'searching'
    : screen === 'comparison-error' ? 'comparing' : screen;
  const step = Math.max(1, steps.indexOf(currentStep) + 1);
  let content;
  let onSkip = screen === 'complete' ? null : skip;
  let onBack = history.length && !['searching', 'comparing'].includes(screen) ? back : null;

  if (screen === 'welcome') {
    content = <section className="screen-card"><h1>{isMale ? 'מצא' : 'מצאי'} את התמונה שממנה נוצר הזיוף</h1><p className="lead">{isMale ? 'עליך להעלות את התמונה שהופצה ואת התמונה המקורית.' : 'עלייך להעלות את התמונה שהופצה ואת התמונה המקורית.'} HerProof משווה ביניהן ומראה מה נערך.</p>
      <div className="form-grid"><label>שם<input value={data.profile.name} onChange={(e) => update('profile', { ...data.profile, name: e.target.value })} autoComplete="given-name" /></label><label>שם משפחה<input value={data.profile.surname} onChange={(e) => update('profile', { ...data.profile, surname: e.target.value })} autoComplete="family-name" placeholder="אופציונלי" /></label></div>
      <fieldset><legend>{isMale ? 'איך לפנות אליך?' : 'איך לפנות אלייך?'}</legend><div className="choice-grid">{[['female', 'נקבה'], ['male', 'זכר'], ['unspecified', isMale ? 'מעדיף לא לציין' : 'מעדיפה לא לציין']].map(([value, label]) => <label className="choice" key={value}><input type="radio" name="gender" checked={data.profile.gender === value} onChange={() => update('profile', { ...data.profile, gender: value })} />{label}</label>)}</div></fieldset>
      <button className="button" type="button" onClick={() => {
        const name = data.profile.name.trim();
        if (name) {
          setSupportName(name);
          move('image');
        } else setErrors({ name: `${isMale ? 'כתוב' : 'כתבי'} את שמך הפרטי כדי להמשיך, או ${isMale ? 'בחר' : 'בחרי'} דילוג.` });
      }}>{continueLabel}</button>{errors.name && <p className="error" role="alert">{errors.name}</p>}</section>;
  } else if (screen === 'image') {
    content = <section className="screen-card"><h1>התמונה שהופצה</h1><h2>יש לך את התמונה?</h2><p className="quiet image-skip-hint">אם לא, {isMale ? 'לחץ' : 'לחצי'} על דילוג</p><ImageDrop title={`${isMale ? 'העלה' : 'העלי'} את התמונה שהופצה`} subtitle="צילום מסך או התמונה שנשלחה" preview={data.circulated?.preview} onFiles={(files) => acceptImage(files, 'circulated')} />{errors.circulated && <p className="error" role="alert">{errors.circulated}</p>}
      {data.circulated && <button className="button" type="button" onClick={() => move('incident')}>{continueLabel}</button>}
    </section>;
  } else if (screen === 'incident') {
    content = <section className="screen-card"><h1>תיאור האירוע</h1><label className="field">{isMale ? 'ספר לנו מה קרה' : 'ספרי לנו מה קרה'}<textarea rows="4" value={data.incident} onChange={(e) => update('incident', e.target.value)} /></label>
      <fieldset><legend>מי יודע?</legend><div className="choice-grid">{supportOptions.map((option) => <label className="choice" key={option}><input type="checkbox" checked={data.support.includes(option)} onChange={() => onSupportToggle(option)} />{option}</label>)}</div></fieldset>
      <fieldset><legend>איפה פורסמה התמונה?</legend><div className="choice-grid">{platformOptions.map((option) => <label className="choice" key={option}><input type="checkbox" checked={data.platforms.includes(option)} onChange={() => onPlatformToggle(option)} />{option}</label>)}</div>{data.platforms.includes('אחר') && <label className="field">איפה עוד?<input value={data.otherPlatform} onChange={(e) => update('otherPlatform', e.target.value)} /></label>}</fieldset>
      <button className="button" type="button" onClick={() => move('source')}>{continueLabel}</button></section>;
  } else if (screen === 'source') {
    content = <section className="screen-card"><h1>{isMale ? 'איך תרצה' : 'איך תרצי'} למצוא את התמונה המקורית?</h1><div className="source-options">
      <label className={`source-option${data.sourceMode === 'manual' ? ' selected' : ''}`}><input type="radio" name="source" checked={data.sourceMode === 'manual'} onChange={() => update('sourceMode', 'manual')} /><span><b>יש לי את התמונה המקורית</b><small>{isMale ? 'העלה תמונת מקור אחת' : 'העלי תמונת מקור אחת'}</small></span></label>
      <label className={`source-option${data.sourceMode === 'gallery' ? ' selected' : ''}`}><input type="radio" name="source" checked={data.sourceMode === 'gallery'} onChange={() => update('sourceMode', 'gallery')} /><span><b>חיפוש בגלריה</b><small>{isMale ? 'בחר כמה תמונות לחיפוש במכשיר' : 'בחרי כמה תמונות לחיפוש במכשיר'}</small></span></label>
      {data.sourceMode === 'manual' && <ImageDrop title={`${isMale ? 'העלה' : 'העלי'} את התמונה המקורית`} subtitle="בחירת תמונה אחת" preview={data.original?.preview} onFiles={(files) => acceptImage(files, 'original')} />}
      {data.sourceMode === 'gallery' && <><ImageDrop title={`${isMale ? 'בחר' : 'בחרי'} תמונות מהגלריה`} subtitle="אפשר לבחור כמה תמונות" multiple onFiles={acceptGalleryFiles} /><div className="folder-picker-row"><ImageFolderPicker title={`${isMale ? 'בחר' : 'בחרי'} תיקייה שלמה`} onFiles={acceptGalleryFiles} /><span className="quiet">{isMale ? 'בחר תיקייה כדי להוסיף את כל התמונות שבה' : 'בחרי תיקייה כדי להוסיף את כל התמונות שבה'}</span></div>{pendingFiles.length > 0 && <p className="quiet" role="status">נבחרו {pendingFiles.length} תמונות לחיפוש.</p>}</>}
    </div>{errors.source && <p className="error" role="alert">{errors.source}</p>}{errors.original && <p className="error" role="alert">{errors.original}</p>}
      <div className="actions"><button className="button" type="button" onClick={() => {
        if (data.sourceMode === 'manual' && data.original) startComparison(data.original);
        else if (data.sourceMode === 'gallery' && pendingFiles.length) startSearch(pendingFiles);
        else setErrors({ source: `${isMale ? 'בחר' : 'בחרי'} אפשרות ${isMale ? 'והעלה' : 'והעלי'} את התמונות הנדרשות.` });
      }}>{continueLabel}</button></div></section>;
  } else if (screen === 'searching') {
    content = <section className="screen-card"><h1>{isMale ? 'מחפש' : 'מחפשת'} תמונות מתאימות</h1><Spinner label="החיפוש מתבצע במכשיר שלך…" />{progress && <><progress max={progress.total} value={progress.done} aria-label="התקדמות סריקת התמונות" /><p className="quiet">נסרקו {progress.done} מתוך {progress.total} תמונות</p></>}</section>;
  } else if (screen === 'candidates') {
    content = <Candidates isMale={isMale} result={data.searchResult} onSelect={startComparison} onNone={searchNextBatch} error={searchError} />;
  } else if (screen === 'no-candidates') {
    content = <section className="screen-card"><h1>לא נמצאו תמונות מתאימות</h1><p>אפשר לבחור תמונות אחרות ולנסות שוב.</p><button className="button" type="button" onClick={back}>חזרה לבחירת תמונות</button></section>;
  } else if (screen === 'search-error') {
    content = <section className="screen-card"><h1>החיפוש לא הושלם</h1><p className="error" role="alert">{searchError}</p><button className="button" type="button" onClick={back}>חזרה לבחירת תמונות</button></section>;
  } else if (screen === 'comparing') content = <section className="screen-card"><h1>מבצע השוואה</h1><Spinner label="מבצע השוואה…" /></section>;
  else if (screen === 'comparison-error') content = <section className="screen-card"><h1>לא הצלחנו להשלים את ההשוואה</h1><p>אפשר לחזור לבחירת תמונה או לעבור להמלצות.</p><button className="button" type="button" onClick={finishWithoutComparison}>להמלצות</button></section>;
  else {
    content = <section className="completion" id="completion"><h1>{data.comparisonDone ? data.comparisonFound ? 'נמצאה השוואה' : 'לא נמצאה השוואה' : 'אז מה עושים עכשיו?'}</h1>
      {data.comparisonDone && data.comparisonFound && data.original && data.circulated && <Result original={data.original.image} fake={data.circulated.image} comparisonData={data.comparisonData} isMale={isMale} />}
      <section className="recommendations" id="recommendations"><NextSteps isMale={isMale} /></section>
      <button className="button print-button" type="button" onClick={saveRecommendationsPdf} disabled={pdfState === 'saving'}>{pdfState === 'saving' ? 'מכינה PDF…' : 'הורדת ההמלצות כ־PDF'}</button>
      {pdfState === 'saved' && <p className="quiet" role="status">קובץ ה־PDF הורד.</p>}
      {pdfState === 'error' && <p className="error" role="alert">לא הצלחנו להכין את קובץ ה־PDF. אפשר לנסות שוב.</p>}
      <button className="button restart-button" type="button" onClick={() => { searchRun.current++; compareRun.current++; setData(initialData); setErrors({}); setProgress(null); setSearchError(''); setPendingFiles([]); setPdfState('idle'); setSupportName(''); setHistory([]); setScreen('welcome'); }}>התחילי מחדש</button>
    </section>;
  }

  return <WizardShell step={step} data={data} theme={theme} supportName={supportName} onBack={onBack} onSkip={onSkip}>{content}</WizardShell>;
}
