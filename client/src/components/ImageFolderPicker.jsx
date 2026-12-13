export default function ImageFolderPicker({ title, onFiles }) {
  return (
    <label className="button folder-picker">
      <input
        type="file"
        accept="image/*"
        multiple
        webkitdirectory=""
        directory=""
        aria-label={title}
        onChange={(event) => {
          const files = [...event.target.files].filter((file) => file.type.startsWith('image/'));
          if (files.length) onFiles(files);
          event.target.value = '';
        }}
      />
      <span>{title}</span>
    </label>
  );
}
