import "./Faq.css";

const ITEMS = [
  {
    q: "Is my image stored?",
    a: "Anonymous analyses aren't saved at all. If you're logged in, the result — scores plus the heatmap overlay, which contains your image — is saved to your private history and nobody else can open it. The upload itself is processed in memory and not written to disk by the server.",
  },
  {
    q: "Does a high synthetic score prove an image is fake?",
    a: "No. It's one classifier's opinion. The attention map shows where it looked, and the four forensic checks are labeled heuristics. Use all of it as input to a human decision, never as a ruling.",
  },
  {
    q: "Why does it work best on portraits?",
    a: "The classifier was trained on portrait images, so that's the domain it's dependable on. How it behaves on landscapes, objects or screenshots hasn't been measured, and the app tells you that rather than guessing.",
  },
  {
    q: "Why only 3 analyses a day without an account?",
    a: "Every analysis is a real model inference, so it has a cost. Guests get 3 a day, free accounts get 10, and the counter resets at UTC midnight. Once a quota is used up, the supplementary evidence is hidden too, since there's no fresh verdict for it to support.",
  },
  {
    q: "How do I know which model produced a result?",
    a: "Every verdict shows the exact checkpoint name, the threshold you used and the inference time, and the downloadable report repeats them — so a result can be traced and reproduced.",
  },
];

export function Faq() {
  return (
    <section className="section" id="faq">
      <div className="section__inner faq">
        <div>
          <p className="section__kicker">Questions</p>
          <h2 className="section__title">Straight answers</h2>
          <p className="section__lede">The things people ask before they trust a detector — answered the way the rest of the app answers them.</p>
        </div>
        <div className="faq__list">
          {ITEMS.map((item) => (
            <details className="faq__item" key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
