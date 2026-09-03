import { useCallback, useRef, useState } from "react";
import "./UploadZone.css";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/bmp"];
const MAX_BYTES = 15 * 1024 * 1024;

interface Props {
  file: File | null;
  previewUrl: string | null;
  onSelect: (file: File) => void;
  onClear: () => void;
  onError: (message: string) => void;
}

export function UploadZone({ file, previewUrl, onSelect, onClear, onError }: Props) {
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const validateAndSelect = useCallback(
    (candidate: File) => {
      if (!ACCEPTED.includes(candidate.type)) {
        onError(`Unsupported file type: ${candidate.type || "unknown"}`);
        return;
      }
      if (candidate.size > MAX_BYTES) {
        onError("File exceeds the 15MB limit");
        return;
      }
      onSelect(candidate);
    },
    [onSelect, onError]
  );

  if (file && previewUrl) {
    return (
      <div className="upload-preview">
        <img src={previewUrl} alt={`Preview of ${file.name}`} />
        <div className="upload-preview__meta">
          <span>{file.name.length > 28 ? `${file.name.slice(0, 28)}…` : file.name}</span>
          <span>{(file.size / 1024).toFixed(1)} KB</span>
        </div>
        <button type="button" className="upload-preview__clear" onClick={onClear}>
          Choose a different image
        </button>
      </div>
    );
  }

  return (
    <div
      className={`upload-zone${dragActive ? " upload-zone--active" : ""}`}
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        const dropped = e.dataTransfer.files?.[0];
        if (dropped) validateAndSelect(dropped);
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
      }}
    >
      <p className="upload-zone__label">DRAG & DROP OR CLICK TO UPLOAD</p>
      <p className="upload-zone__hint">JPG · PNG · WEBP · BMP — up to 15MB</p>
      <input
        ref={inputRef}
        className="upload-zone__input"
        type="file"
        accept={ACCEPTED.join(",")}
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) validateAndSelect(picked);
        }}
      />
    </div>
  );
}
