import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { UploadZone } from "./UploadZone";

function renderZone(onSelect = vi.fn(), onError = vi.fn()) {
  render(<UploadZone file={null} previewUrl={null} onSelect={onSelect} onError={onError} />);
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  return { input, onSelect, onError };
}

// jsdom won't let fireEvent.change set `files` via a plain object target —
// HTMLInputElement.files is backed by a real FileList, so it has to be
// defined directly on the element.
function selectFile(input: HTMLInputElement, file: File) {
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  fireEvent.change(input);
}

describe("UploadZone", () => {
  it("shows the upload prompt when no file is selected", () => {
    renderZone();
    expect(screen.getByText("Drop media for forensic analysis")).toBeInTheDocument();
  });

  it("rejects an unsupported file type without calling onSelect", () => {
    const { input, onSelect, onError } = renderZone();
    const badFile = new File(["not an image"], "notes.txt", { type: "text/plain" });
    selectFile(input, badFile);
    expect(onSelect).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith(expect.stringContaining("Unsupported file type"));
  });

  it("rejects a file over the 15MB limit", () => {
    const { input, onSelect, onError } = renderZone();
    const bigFile = new File([new ArrayBuffer(16 * 1024 * 1024)], "big.jpg", { type: "image/jpeg" });
    selectFile(input, bigFile);
    expect(onSelect).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith(expect.stringContaining("15MB"));
  });

  it("accepts a valid image and calls onSelect", () => {
    const { input, onSelect, onError } = renderZone();
    const goodFile = new File(["fake-image-bytes"], "photo.jpg", { type: "image/jpeg" });
    selectFile(input, goodFile);
    expect(onSelect).toHaveBeenCalledWith(goodFile);
    expect(onError).toHaveBeenCalledWith("");
  });
});
