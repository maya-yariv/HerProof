// "What to do now"
// TODO (Role 4): verify and update every link and instruction against the official source, and add steps for each platform.
// TODO (Role 4): message template "how to tell parents / the school counselor".

const steps = [
  { title: 'לא למחוק ולא לענות', text: 'שמרי צילומי מסך של ההודעה, הקבוצה והחשבון שהפיץ, כולל תאריך ושעה. אל תעני למי שהפיץ.' },
  { title: 'לדווח לפלטפורמה', text: 'באינסטגרם, בוואטסאפ, בטיקטוק ובטלגרם יש אפשרות לדווח על תוכן אינטימי שפורסם בלי הסכמה.' },
  { title: 'לפנות למוקד 105', text: 'המוקד הלאומי להגנה על ילדים ברשת. אפשר לפנות בטלפון 105 או בוואטסאפ.' },
  { title: 'StopNCII', text: 'שירות שיוצר "טביעת אצבע" של התמונה על המכשיר שלך, כדי שפלטפורמות יחסמו אותה. התמונה עצמה לא נשלחת.' },
  { title: 'לספר למבוגר שאת סומכת עליו', text: 'הורה, יועצת או מורה. את תמונת ההוכחה והדוח אפשר להראות להם.' },
];

export default function NextSteps() {
  return (
    <section className="band">
      <h2>מה עושים עכשיו</h2>
      <p className="quiet">זה לא באשמתך, ואת לא לבד.</p>
      <ol className="steps">
        {steps.map((s) => (
          <li key={s.title}><b>{s.title}.</b> {s.text}</li>
        ))}
      </ol>
    </section>
  );
}
