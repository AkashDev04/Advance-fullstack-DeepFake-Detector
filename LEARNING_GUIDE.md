# Learning Guide: DeepFake Forensics — How This Project Actually Works

This document exists so that anyone (including future-you, six months from
now) can read it and understand the whole system: what it does, how the
pieces fit together, why each technical decision was made, and how the
core algorithms actually work — not just that they exist.

---

## 1. What this project is

An image authenticity checker: upload a photo, get (1) a neural network's
verdict on real-vs-fake, (2) a visual explanation of *why* (Grad-CAM
attention map), and (3) four supplementary classical forensic signals
(ELA, JPEG Ghost, DCT frequency, EXIF metadata) — each one clearly labeled
as a heuristic, not proof.

The single idea that shapes almost every other decision in this project:
**a verdict without a reason is just a guess in a nicer font.** Every
feature exists to make the system's reasoning inspectable, not just its
output.

---

## 2. Architecture — the big picture

```
Browser
   │
   ▼
┌─────────────┐      /api/*       ┌──────────────┐      HTTP        ┌──────────────┐
│   frontend   │ ───────────────▶ │   backend    │ ───────────────▶ │  ml-service  │
│ React + TS   │  (nginx proxy    │ Node/Express │  (fetch +        │ FastAPI +    │
│  (Vite)      │   in prod, Vite  │      + TS    │   FormData)      │  PyTorch     │
│              │   proxy in dev)  │              │                  │              │
└─────────────┘                  └──────┬───────┘                  └──────────────┘
                                         │
                                         ▼
                                  ┌──────────────┐
                                  │   MongoDB    │
                                  │ (analyses,   │
                                  │  users)      │
                                  └──────────────┘
```

**Why three services instead of one monolith?** Because inference and
everything else have genuinely different resource profiles and failure
modes. The ML service is CPU/memory-heavy and stateless per request; the
backend is I/O-bound (database, auth) and needs to stay responsive even if
inference is slow. Splitting them means you can scale, deploy, and reason
about them independently — and it's a real, defensible architecture
decision, not just "more services for the resume."

**Why not five+ microservices** (separate auth service, separate upload
service, message queue, etc.)? Because nothing in this project's actual
requirements justifies that complexity. A single Node gateway handling
auth + persistence + one Python service handling inference is the right
size for what this does. Overengineering past your actual scale is a
real anti-pattern, not a sign of skill.

### Request flow: "analyze an image", end to end

1. User selects a file in `UploadZone` (frontend). Client-side validation
   checks type/size before anything is sent.
2. User clicks "Run analysis". `Analyzer.tsx` fires two requests in
   parallel via `Promise.allSettled`: `POST /api/analyses` (main verdict)
   and `POST /api/forensics` (the four supplementary signals). Parallel,
   not sequential — and one failing doesn't block the other from
   resolving, which is exactly what `allSettled` (vs. `all`) is for.
3. Backend's `/api/analyses` route: validates the upload (mimetype,
   15MB limit via multer), forwards the raw bytes as `FormData` to the
   ml-service's `/predict` endpoint, waits for the JSON response.
4. ml-service: decodes the image, runs it through EfficientNet-B3,
   computes the sigmoid output, applies your threshold to get a verdict,
   computes a Grad-CAM overlay, returns everything as JSON (verdict,
   scores, risk, base64 PNG overlay).
5. Backend persists the result to MongoDB (`Analysis` collection) and
   returns it to the frontend.
6. Frontend renders the verdict panel, the "why" narrative, and (once the
   forensics call also resolves) the four evidence cards.

---

## 3. Technology stack — and why each choice

| Layer | Choice | Why this, not the obvious alternative |
|---|---|---|
| Frontend | React + TypeScript + Vite | Vite over Create React App: CRA is effectively unmaintained; Vite's dev server is materially faster. TypeScript throughout because the job target ("AI Full Stack Developer") expects it, and it catches real bugs (see the `dct_frequency_map` incident in §8). |
| Backend | Node.js + Express + TypeScript | Express over Fastify/NestJS: Express is simpler, better known, and this project's routing needs are simple enough that a heavier framework buys nothing. NestJS's DI/decorator style is arguably a better fit for larger APIs, but would be complexity without payoff here. |
| ML service | Python + FastAPI | FastAPI over Flask: native async, automatic OpenAPI docs (`/docs`), and first-class dependency injection (`Depends()`) — which turned out to matter a lot for testing (§7). |
| Database | MongoDB + Mongoose | Document model fits an `Analysis` record naturally (nested Grad-CAM data, varying forensic fields) without a rigid relational schema. A relational DB (Postgres) would also have worked fine here — this wasn't a case where only one option was viable, just a reasonable fit. |
| Model | PyTorch, EfficientNet-B3 | Already trained before this rebuild began (multi-phase, EWC continual learning) — the rebuild's job was to serve it well, not choose it. |
| Auth | JWT, optional-by-default | Stateless (no session store needed), and "optional" matches the product's actual shape: anonymous analysis works (like the original single-user tool), logging in just scopes your history. |
| Containers | Docker Compose (not Kubernetes) | Four services on one host is exactly what Compose is for. Kubernetes is real infrastructure for real scale problems this project doesn't have. |
| Testing | Vitest + Supertest (backend), Vitest + Testing Library (frontend), pytest (ml-service) | Chosen per-ecosystem convention rather than trying to unify tooling across three different languages. |

---

## 4. Backend deep dive (`backend/src/`)

### Middleware chain (`index.ts`)

```ts
app.use(helmet());                                    // security headers
app.use(cors({ origin: env.corsOrigin }));             // restrict cross-origin
app.use(morgan("dev"));                                // request logging
app.use(express.json({ limit: "1mb" }));               // body parsing, capped
app.use(attachUser);                                   // optional JWT decode
...
app.use("/api/analyses", uploadLimiter, analysesRouter);  // rate-limited
app.use("/api/forensics", uploadLimiter, forensicsRouter);
...
app.use(errorHandler);                                 // must be LAST
```

Order matters here: `attachUser` runs before routes so `req.userId` is
available everywhere; `errorHandler` must be registered last because
Express identifies error-handling middleware by its four-argument
signature and only calls it after `next(err)` — putting it earlier would
mean it never fires.

### The auth pattern: optional, not required

```ts
export function attachUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    try {
      const payload = jwt.verify(header.slice(7), env.jwtSecret) as { sub: string };
      req.userId = payload.sub;
    } catch {
      // invalid/expired token: proceed unauthenticated rather than hard-failing
    }
  }
  next();
}
```

A request with no token, or a bad token, is *not* rejected here — it just
proceeds without `req.userId` set. `requireAuth` (a separate, unused-so-far
middleware) exists for routes that genuinely need to reject unauthenticated
requests. This two-tier pattern (attach-if-present vs. require) is a
common, deliberate choice — it lets the same route serve both anonymous
and logged-in users differently, which is exactly what `/api/analyses`
does (scopes history to `req.userId` if present, shows all otherwise).

### The gateway pattern: Node never does inference

```ts
const forwardForm = new FormData();
forwardForm.append("file", new Blob([req.file.buffer], { type: req.file.mimetype }), req.file.originalname);
const mlResponse = await fetch(`${env.mlServiceUrl}/predict?threshold=${threshold}...`, {
  method: "POST", body: forwardForm,
});
```

The backend's only job with the actual image is to validate it and hand
it off. It never touches PyTorch. This is the concrete answer to "why two
backends": Node owns HTTP/auth/persistence concerns, Python owns
numerical/ML concerns, and the boundary between them is a plain HTTP call
— easy to reason about, easy to test (see §7), easy to scale
independently.

### Error handling: one path, no leaks

```ts
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(err);
  return res.status(500).json({ error: "Internal server error" });
}
```

Every route calls `next(err)` on failure rather than handling errors
inline. Known, expected errors (bad input, not found, upstream failure)
are thrown as `ApiError(status, message)` and surface their real message.
Anything else — a genuine bug, a database hiccup — gets logged
server-side but the client only ever sees "Internal server error", never
a stack trace or a raw exception message. There's a real test for this
specifically (`errorHandler.test.ts::"never leaks..."`) — it's the kind
of thing that's easy to accidentally regress.

---

## 5. ML service deep dive (`ml-service/app/`)

### Dependency injection, and why it matters here

```python
@router.post("", response_model=PredictionResponse)
async def predict_image(
    file: UploadFile = File(...),
    threshold: float = Query(0.5, ge=0.05, le=0.95),
    model: DeepfakeModel = Depends(get_model),
):
```

`model` is injected via `Depends(get_model)` rather than the route calling
`get_model()` itself. This looks like a small style choice but it's what
makes the endpoint testable: FastAPI's `app.dependency_overrides[get_model]
= lambda: stub_model` lets a test swap in a fake model with zero real
weights, so `/predict`'s validation and response-shaping logic can be
tested in CI without a 40MB checkpoint. This is a concrete example of a
testability concern actually changing the production code's structure —
not a testing afterthought bolted on top.

### The model: single-output sigmoid, not two-class softmax

```python
state_dict = torch.load(path, map_location=self.device)
output_dim = state_dict["classifier.1.weight"].shape[0]   # dynamically detected
model = models.efficientnet_b3(weights=None)
model.classifier[1] = nn.Linear(1536, output_dim)
```

The checkpoint has one output neuron. `sigmoid(logit)` close to 1 means
real, close to 0 means fake — this was verified against the original
training's label ordering and must never be silently swapped for a
generic two-class softmax assumption, because that would flip every
prediction without any visible error.

### The bug that shaped the whole risk-scoring design

Original prototype: `risk = "CRITICAL" if fake_score > .85 else "HIGH" if
fake_score > .70 else "MODERATE"` — hardcoded absolute cutoffs. Move the
sensitivity threshold slider and the risk labels silently stopped meaning
what they said, because they were computed independently of the
threshold that determined the verdict in the first place.

The fix, in `inference.py`:

```python
def _risk_band(verdict: str, confidence: float, threshold: float) -> str:
    if verdict == "UNCERTAIN":
        return "INCONCLUSIVE"
    headroom = max(1e-6, 1.0 - threshold)
    margin = max(0.0, min(1.0, (confidence - threshold) / headroom))
    if verdict == "REAL":
        return "NONE" if margin > 0.6 else "LOW"
    if margin > 0.6:
        return "CRITICAL"
    if margin > 0.35:
        return "HIGH"
    return "MODERATE"
```

`margin` measures how far the confidence sits *above the threshold*,
relative to the remaining headroom to 1.0 — so the same 0.92 confidence
score means "very confidently past a lenient bar" (NONE risk) at
threshold 0.5, but "barely past a strict bar" (LOW risk) at threshold
0.9. Same number, different meaning, because the meaning genuinely
depends on where you set the bar. This is a real regression test
(`test_risk_band_is_relative_to_threshold_not_hardcoded`) precisely
because it's the kind of bug that's easy to silently reintroduce.

### Grad-CAM — what it actually computes, and the multi-layer extension

Standard Grad-CAM, conceptually:
1. Run the image forward through the network, keeping the activations of
   one convolutional layer.
2. Run backward from the model's output to that layer, getting the
   gradient of the output with respect to each activation channel.
3. Global-average-pool each channel's gradient into a single "importance
   weight" for that channel.
4. Weighted-sum the activation channels using those weights → a single
   2D map. ReLU it (only positive influence matters), normalize to
   [0, 1], resize up to the original image size.

This project extends that to **multiple layers at once**:

```python
layer_indices = sorted(set(min(i, num_blocks - 1) for i in (num_blocks // 3, num_blocks // 2, num_blocks - 2, num_blocks - 1)))
# for EfficientNet-B3's 9 feature blocks: [3, 4, 7, 8]
weights_by_depth = {idx: 0.4 + 0.6 * (rank / max(1, len(layer_indices) - 1)) for rank, idx in enumerate(layer_indices)}
```

Shallower blocks (index 3) preserve more spatial detail but less semantic
meaning; deeper blocks (index 8) are the reverse. Hooking several blocks
in one forward/backward pass and combining their per-layer CAMs
(depth-weighted, deeper layers weighted more) produces a visibly more
detailed heatmap than any single layer alone — because it genuinely is
combining more real information, not a rendering trick.

The overlay itself uses OpenCV's `COLORMAP_TURBO` (the standard
blue→red gradient most published Grad-CAM tools use) rather than a
hand-rolled color tint — same underlying attention values, more legible
and more conventional rendering.

### The four forensic signals — the actual algorithms

**ELA (Error Level Analysis)** — re-save the image as a JPEG at a fixed
quality (90), compare pixel-by-pixel against the original. Regions that
were edited or pasted in after the original save tend to have a
*different* compression history, so they show a different error level
than the untouched parts of the image when both get uniformly
re-compressed. `mean_error` / `std_error` above a threshold (12 / 18) is
flagged "elevated" — cutoffs inherited from the original prototype,
**not independently validated against a labeled dataset** (this is stated
honestly in every response this endpoint returns).

**JPEG Ghost** — re-save the image across a *range* of quality levels
(50 through 95), and for each one compute the mean squared error against
the original. The quality level with the *lowest* error is the best guess
at what the image was originally saved at. If different regions of the
image "want" different qualities — if a pasted patch's error doesn't
bottom out at the same quality as the rest of the image — that's
"ghosting," a classic double-compression signature.

**DCT frequency map** — split the image into 8×8 blocks (the same block
size JPEG itself uses), run a 2D discrete cosine transform on each block,
and look at the high-frequency corner of each block's DCT coefficients.
GAN-generated images sometimes carry unusual high-frequency energy
patterns (an artifact of upsampling layers in the generator) that don't
match natural camera-captured texture. This is a real, published area of
deepfake-detection research — this implementation is a simple version of
the idea, not a state-of-the-art one.

**Metadata (EXIF)** — pure presence/absence reporting. Does the file
still carry camera make/model tags? Does its software tag mention a
known AI-generation or heavy-editing tool? Read *before* the image gets
`.convert("RGB")`'d, because that conversion can silently strip EXIF.

### The honesty pattern — the most important design decision in the project

The single biggest technical-integrity issue found in the original
prototype was its `explain()` function: it computed some real pixel
statistics (skin variance, symmetry, edge sharpness) and then wrapped
them in confident, specific narrative claims ("unnaturally polished skin
consistent with GAN generation") that the statistics themselves didn't
actually support. It *looked* like the model's reasoning. It wasn't —
it was independent pixel math, narrated as if it were validated
diagnostic evidence.

The fix wasn't to remove the pixel statistics — they're genuinely useful
context. It was to stop overclaiming what they mean. Every heuristic
signal in this project now returns its number *and* an explicit
disclaimer:

```python
disclaimer: str = (
    "Classical signal-processing heuristic, not derived from the trained model and not "
    "independently validated against a labeled dataset. Treat as a supplementary signal, "
    "not standalone evidence."
)
```

And the frontend's "why this verdict" narrative (`DecisionBreakdown.tsx`)
is templated *only* from fields the APIs actually returned — it will say
"ELA mean error 14.3, above the 12.0 reference threshold" (a real,
traceable number) and will never say "unnaturally polished skin" (a
claim nothing in this pipeline measures).

---

## 6. Frontend deep dive (`frontend/src/`)

### State lives in one place: `Analyzer.tsx`

There's no Redux, no global state library. `Analyzer.tsx` owns `file`,
`threshold`, `result`, `forensics`, and their loading/error states, and
passes them down as props. For an app this size, prop-drilling from one
orchestrating page component is simpler to trace than a global store —
adding Redux here would be complexity without a problem it solves.

### Why `Promise.allSettled`, specifically

```ts
const [analysisOutcome, forensicsOutcome] = await Promise.allSettled([analysisPromise, forensicsPromise]);
```

`Promise.all` rejects entirely if *either* promise rejects — you'd lose
the successful result too. `allSettled` always resolves, giving you the
status of each independently, which matches the real requirement: if the
ml-service is briefly down, the main verdict failing shouldn't also wipe
out a forensics result that happened to succeed (or vice versa).

### `useReveal` — a hook instead of a dependency

```ts
export function useReveal<T extends HTMLElement>(threshold = 0.2) {
  const ref = useRef<T | null>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { threshold });
    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);
  return { ref, visible };
}
```

Scroll-triggered reveal animations are usually reached for via a library
(Framer Motion, AOS). `IntersectionObserver` is a native browser API that
does exactly what's needed here — fire once when an element enters the
viewport — in about 15 lines, with no bundle-size cost. `observer.disconnect()`
after the first trigger means it only ever fires once per element, not on
every scroll back-and-forth.

### `RadialGauge` — and the bug that taught a real lesson

```tsx
const clamped = Math.min(Math.max(value, 0), 1);
const offset = circumference * (1 - clamped);
...
{Math.round(clamped * 100)}%
```

The ring is drawn via SVG's `stroke-dasharray`/`stroke-dashoffset` trick:
a circle's full circumference is set as the dash pattern, and the
"offset" controls how much of it is hidden, creating a progress-ring
effect. The bug (caught by an actual test, not code review): the ring's
`offset` calculation clamped `value` to `[0, 1]`, but the *text label*
below it used the raw, unclamped `value` — so a value of 1.5 showed a
full ring next to the text "150%". Both now derive from the same
`clamped` variable. Small bug, real lesson: a value used in two places
needs to be validated once, not twice separately.

---

## 7. Testing strategy — what's tested, and why that way

**Backend**: routes are tested with mocked Mongoose models
(`vi.mock("../models/Analysis.js")`) and a mocked `global.fetch`, driven
through `supertest`. This deliberately avoids spinning up a real MongoDB
(via `mongodb-memory-server` or similar) — that would mean downloading a
real `mongod` binary in CI for every run, which is slower and adds a
moving part for very little extra confidence, since the thing actually
being tested here is the *route's logic* (validation, error mapping,
what gets passed to the model), not Mongoose itself.

**ML service**: `test_forensics.py` doesn't mock anything — it builds a
synthetic "natural" image and a synthetic "spliced edit" of it, runs the
real ELA/Ghost/DCT functions, and asserts the elevated flags actually
flip between the two. `test_inference.py` and `test_api.py` use a stub
model (see §5's DI section) so the risk-band math and the `/predict`
endpoint's contract can be tested without a real 40MB checkpoint in CI.

**Frontend**: component tests using React Testing Library. Two real bugs
were caught by writing these (not by inspection): the `RadialGauge`
clamp bug above, and a missing test-cleanup step where `document.querySelector`
was silently matching a stale element left over from an earlier test's
unmounted render — fixed once, at the `test-setup.ts` level, so it can't
recur test-by-test.

**Evaluation metrics** (`eval/metrics.py`) are tested completely
separately from anything that needs a model — pure `numpy`/`scikit-learn`
math, verified with a perfect-classifier case, an all-wrong case, and an
edge case (only one class present, where ROC-AUC is mathematically
undefined and must report `NaN`, not a misleadingly perfect or zero score).

---

## 8. Known limitations — stated plainly, same as in the product itself

- Single images only — no video, batch, or audio deepfake detection.
- ELA/JPEG-Ghost/DCT elevation thresholds are inherited from the original
  prototype's informal cutoffs, not independently validated against a
  labeled dataset.
- The model was trained primarily on portrait images; accuracy on
  non-portrait content hasn't been separately measured.
- Docker Compose and the ml-service's pytest suite were built and
  reviewed carefully, but not executed end-to-end in the development
  sandbox (no Docker daemon available there, and installing full PyTorch
  pulled a multi-gigabyte CUDA build that exhausted sandbox disk). Both
  need a real run-through to move from "should work" to "confirmed working."
