import { buildChecks, buildNarrative, checkAgreement, agreementNote } from "../../lib/decisionText";
import { verdictAt, type VerdictName } from "../../lib/spectrum";
import type { AnalysisResult, ForensicsResult } from "../../types";
import { CompareSlider } from "./CompareSlider";
import "./DecisionBreakdown.css";

interface Props {
  result: AnalysisResult | null;
  forensics: ForensicsResult | null;
  forensicsLoading?: boolean;
  originalUrl?: string | null;
}

const STRIP = [0.5, 0.6, 0.7, 0.8, 0.9];
const WORD: Record<VerdictName, string> = { REAL: "Authentic", FAKE: "Manipulated", UNCERTAIN: "Uncertain" };
const STANCE_LABEL = { flags: "Flags manipulation", clear: "Looks normal", neutral: "No data" } as const;

// Everything on this panel is derived from numbers the APIs returned — the
// narrative, the check ledger and the threshold strip are all deterministic
// functions of them. Nothing is described that wasn't measured.
function thresholdStory(r: AnalysisResult): string {
  const top = Math.max(r.realScore, r.fakeScore);
  const topName: VerdictName = r.realScore >= r.fakeScore ? "REAL" : "FAKE";
  if (r.verdict === "UNCERTAIN") {
    return `Lowering the threshold to ${top.toFixed(2)} or below would force a call: ${WORD[topName]}.`;
  }
  return `This call holds at any threshold up to ${top.toFixed(2)}; set it higher and the same score becomes Uncertain.`;
}

export function DecisionBreakdown({ result, forensics, forensicsLoading, originalUrl }: Props) {
  if (!result) return null;

  const checks = buildChecks(forensics);
  const agreement = checkAgreement(result.verdict, checks);
  const overlay = result.gradcamOverlayPngB64 ? `data:image/png;base64,${result.gradcamOverlayPngB64}` : null;
  const strip = Array.from(new Set([...STRIP, Number(result.threshold.toFixed(2))])).sort((a, b) => a - b);

  return (
    <div className="panel why">
      <div className="why__visual">
        <p className="why__eyebrow">Where the model looked</p>
        {overlay && originalUrl ? (
          <CompareSlider originalSrc={originalUrl} overlaySrc={overlay} />
        ) : overlay ? (
          <img className="why__img" src={overlay} alt="Grad-CAM attention overlay" />
        ) : (
          <p className="why__muted">No attention overlay was returned for this analysis.</p>
        )}
        <div className="why__legend" aria-hidden="true"><span>Low influence</span><i /><span>High influence</span></div>
        <p className="why__muted">
          Warmer regions pulled the decision harder. Attention shows where the model looked — it doesn't prove manipulation on its own.
        </p>
      </div>

      <div className="why__body">
        <header>
          <p className="why__eyebrow">Why this verdict</p>
          <p className="why__narrative">{buildNarrative(result)}</p>
        </header>

        <section className="why__section">
          <h3>Do the other checks agree?</h3>
          {forensics ? (
            <>
              <div className="why__dots" aria-hidden="true">
                {checks.map((c) => <span key={c.label} className={`why__dot why__dot--${c.stance}`} title={c.label} />)}
              </div>
              <p className="why__summary">
                {agreement.decisive ? (
                  <>
                    <strong>{agreement.supporting} of {agreement.total}</strong> checks point the same way as the verdict
                    {agreement.opposing > 0 && <>, {agreement.opposing} the other way</>}
                    {agreement.neutral > 0 && <>, {agreement.neutral} had nothing to say</>}.
                  </>
                ) : (
                  <>Mixed picture — no firm verdict to line the checks up against.</>
                )}
              </p>
              <ul className="why__ledger">
                {checks.map((c, i) => (
                  <li key={c.label} className={`why__check why__check--${c.stance}`} style={{ "--i": i } as React.CSSProperties}>
                    <span className="why__check-head"><b>{c.label}</b><em>{STANCE_LABEL[c.stance]}</em></span>
                    <span className="why__check-text">{c.text}</span>
                  </li>
                ))}
              </ul>
              <p className="why__note">{agreementNote(result.verdict, agreement)}</p>
            </>
          ) : (
            <p className="why__muted">{forensicsLoading ? "Running the supplementary checks…" : "Supplementary checks weren't available for this image."}</p>
          )}
        </section>

        <section className="why__section">
          <h3>Would a different threshold change it?</h3>
          <div className="why__strip">
            {strip.map((t) => {
              const v = verdictAt(result.realScore, t);
              return (
                <div key={t} className={`why__tchip why__tchip--${v.toLowerCase()}${Math.abs(t - result.threshold) < 0.005 ? " is-current" : ""}`}>
                  <span>{t.toFixed(2)}</span>
                  <b>{WORD[v]}</b>
                </div>
              );
            })}
          </div>
          <p className="why__note">{thresholdStory(result)}</p>
        </section>
      </div>
    </div>
  );
}
