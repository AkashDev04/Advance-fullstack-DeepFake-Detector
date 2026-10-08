// Positions (0-100) on the "synthetic score" axis: where the result landed,
// and the decision zone implied by the user's threshold. Mirrors the
// ml-service rule: REAL if real_score >= threshold, else FAKE if fake_score
// >= threshold, else UNCERTAIN — so the uncertain band is [1 - t, t] when t > 0.5.
export function spectrumGeometry(fakeScore: number, threshold: number) {
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  return {
    marker: clamp(fakeScore) * 100,
    lo: clamp(1 - threshold) * 100,
    hi: clamp(Math.max(threshold, 1 - threshold)) * 100,
  };
}
