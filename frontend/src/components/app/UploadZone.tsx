import { useCallback, useRef, useState } from "react";
import "./UploadZone.css";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/bmp"];
const MAX_BYTES = 15 * 1024 * 1024;

interface Props {
  file: File | null;
  previewUrl: string | null;
  onSelect: (file: File) => void;
  onError: (message: string) => void;
}

// Both the empty state and the "already have an image" state accept a new
// drop or click — replacing is always a single action, never
// clear-then-re-add.
export function UploadZone({ file, previewUrl, onSelect, onError }: Props) {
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
      onError("");
      onSelect(candidate);
    },
    [onSelect, onError]
  );

  const openPicker = () => inputRef.current?.click();

  const dragHandlers = {
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setDragActive(true); },
    onDragLeave: () => setDragActive(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDragActive(false);
      const dropped = e.dataTransfer.files?.[0];
      if (dropped) validateAndSelect(dropped);
    },
  };

  const sharedInput = (
    <input
      ref={inputRef}
      className="upload-zone__input"
      type="file"
      accept={ACCEPTED.join(",")}
      onChange={(e) => {
        const picked = e.target.files?.[0];
        if (picked) validateAndSelect(picked);
        e.target.value = "";
      }}
    />
  );

  if (file && previewUrl) {
    return (
      <div
        className={`upload-preview${dragActive ? " upload-preview--active" : ""}`}
        onClick={openPicker}
        role="button"
        tabIndex={0}
        aria-label="Replace image"
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") openPicker(); }}
        {...dragHandlers}
      >
        <img src={previewUrl} alt={`Preview of ${file.name}`} />
        <div className="upload-preview__replace">
          <span className="btn btn--primary upload-preview__replace-btn">Drop or click to replace image</span>
        </div>
        <div className="upload-preview__meta">
          <span>{file.name.length > 28 ? `${file.name.slice(0, 28)}…` : file.name}</span>
          <span>{(file.size / 1024).toFixed(1)} KB</span>
        </div>
        {sharedInput}
      </div>
    );
  }

  return (
    <div
      className={`upload-zone${dragActive ? " upload-zone--active" : ""}`}
      onClick={openPicker}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") openPicker(); }}
      {...dragHandlers}
    >
      <p className="upload-zone__label">Drop media for forensic analysis</p>
      <p className="upload-zone__hint">JPG · PNG · WEBP · BMP — up to 15MB</p>
      <span className="upload-zone__scope">Best results on portrait / headshot photos</span>
      {sharedInput}
    </div>
  );
}
