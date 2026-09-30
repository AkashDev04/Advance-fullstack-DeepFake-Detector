import { describe, it, expect } from "vitest";
import { buildReportHtml } from "./report";
import type { AnalysisResult, ForensicsResult } from "../types";

const result: AnalysisResult = {
  _id: "abc123",
  filename: "portrait.jpg",
  verdict: "FAKE",
  realScore: 0.1,
  fakeScore: 0.9,
  confidence: 0.9,
  risk: "CRITICAL",
  threshold: 0.5,
  modelVersion: "model.pt",
  inferenceMs: 12.3,
  gradcamOverlayPngB64: "AAAA",
  createdAt: "2026-09-27T00:00:00.000Z",
};

const forensics: ForensicsResult = {
  ela: { mean_error: 14, max_error: 200, std_error: 20, elevated: true, disclaimer: "ELA-DISCLAIMER", overlay_png_b64: "AAAA" },
  jpeg_ghost: { ghost_score: 9, estimated_quality: 85, elevated: true, disclaimer: "GHOST-DISCLAIMER", overlay_png_b64: "BBBB" },
  dct: { high_freq_energy: 0.3, elevated: true, disclaimer: "DCT-DISCLAIMER", overlay_png_b64: "CCCC" },
  metadata: {
    has_exif: true,
    camera_make: null,
    camera_model: null,
    software_tag: "<img src=x onerror=alert(1)>",
    likely_ai_or_edited_signature: false,
    disclaimer: "META-DISCLAIMER",
  },
  artifacts: { skin_smoothness: 30, color_channel_variance: 1, edge_sharpness: 10, disclaimer: "ARTIFACT-DISCLAIMER" },
};

describe("buildReportHtml", () => {
  it("escapes attacker-controlled EXIF text so a crafted image can't inject markup", () => {
    const html = buildReportHtml(result, forensics);
    expect(html).not.toContain("<img src=x onerror");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });

  it("escapes the uploaded filename", () => {
    const html = buildReportHtml({ ...result, filename: "<script>alert(1)</script>.jpg" }, forensics);
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("includes the verdict and every supplementary-evidence disclaimer, not just the numbers", () => {
    const html = buildReportHtml(result, forensics);
    expect(html).toContain("Likely Manipulated");
    for (const d of ["ELA-DISCLAIMER", "GHOST-DISCLAIMER", "DCT-DISCLAIMER", "META-DISCLAIMER", "ARTIFACT-DISCLAIMER"]) {
      expect(html).toContain(d);
    }
  });

  it("says supplementary evidence wasn't run instead of silently omitting the section", () => {
    const html = buildReportHtml(result, null);
    expect(html).toContain("Not run for this analysis");
  });

  it("only embeds the subject image if it is a well-formed JPEG data URL", () => {
    const good = buildReportHtml(result, forensics, "data:image/jpeg;base64,/9j/4AAQ");
    const bad = buildReportHtml(result, forensics, 'javascript:alert(1)" onerror="x');
    expect(good).toContain('class="subject"');
    expect(bad).not.toContain('class="subject"');
  });

  it("is a print-friendly light document (browsers drop dark backgrounds when printing)", () => {
    expect(buildReportHtml(result, forensics)).toContain("background: #fff");
  });
});
