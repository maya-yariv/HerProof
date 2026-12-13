// אזור העלאה: לחיצה או גרירה של קובץ (או כמה קבצים כש-multiple)
import { useState } from 'react';

export default function ImageDrop({ title, subtitle, multiple = false, preview, onFiles, inputRef }) {
  const [over, setOver] = useState(false);
  const handle = (list) => {
    const files = [...list].filter((f) => f.type.startsWith('image/'));
    if (files.length) onFiles(files);
  };
  return (
    <label
      className={`drop${over ? ' over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); handle(e.dataTransfer.files); }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={multiple}
        aria-label={title}
        onChange={(e) => {
          handle(e.target.files);
          e.target.value = '';
        }}
      />
      {preview ? (
        <img src={preview} alt="" />
      ) : (
        <div>
          <div className="t">{title}</div>
          <div className="s">{subtitle}</div>
        </div>
      )}
    </label>
  );
}
