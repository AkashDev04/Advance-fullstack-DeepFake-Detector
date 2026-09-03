import "./Problem.css";

export function Problem() {
  return (
    <section className="section">
      <div className="section__inner">
        <div className="section__head">
          <p className="section__kicker">The problem</p>
          <h2 className="section__title">A verdict without a reason is just a guess in a nicer font</h2>
          <p className="section__lede">
            Most detection tools return a single number and ask you to trust it. That's not
            enough for a journalist deciding whether to run a photo, a moderator deciding
            whether to remove one, or an investigator who has to defend the call later.
          </p>
        </div>
        <div className="problem__grid">
          <div className="problem__cell panel">
            <h3 className="problem__cell-title">Opaque scores</h3>
            <p className="problem__cell-body">
              A percentage with no explanation of what drove it can't be checked, questioned,
              or defended in front of someone who disagrees.
            </p>
          </div>
          <div className="problem__cell panel">
            <h3 className="problem__cell-title">Overclaimed certainty</h3>
            <p className="problem__cell-body">
              Forensic-sounding language often outruns what the underlying method can
              actually support — confidence theater instead of evidence.
            </p>
          </div>
          <div className="problem__cell panel">
            <h3 className="problem__cell-title">No trace to follow</h3>
            <p className="problem__cell-body">
              Without a record of what was analyzed, when, and by which model version, a
              result can't hold up outside the tool that produced it.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
