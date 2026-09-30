# Interview Prep: DeepFake Forensics

Real answers, not talking points — each one traceable to something
actually in this codebase. Read `LEARNING_GUIDE.md` first if a term here
is unfamiliar; this document assumes that context.

---

## System design

**Q: Why is inference in a separate service from the rest of the backend?**
Different resource profile (CPU/memory-heavy, stateless per-request) and a
different language ecosystem (PyTorch is Python-only). Splitting them
means the Node gateway stays responsive even if a particular inference
call is slow, and each service can be scaled or redeployed independently.
The concrete coupling between them is a single HTTP call — deliberately
thin.

**Q: How does the frontend talk to the backend? Walk me through it.**
In dev, Vite's dev server proxies `/api/*` to `localhost:4000`. In
production (Docker), nginx serves the built static files and reverse-proxies
`/api/*` to the `backend` container by Docker's internal service name.
Either way, the browser only ever talks to one origin — it never calls the
ml-service directly.

**Q: What happens under a large upload?**
Multer's `memoryStorage` with a 15MB limit rejects anything bigger before
it reaches the route handler; the same 15MB cap is enforced independently
in the ml-service's `/predict` endpoint, and checked client-side in
`UploadZone.tsx` before the request is even sent — three layers, not
because one isn't enough but because client-side is a UX nicety (fail
fast, no network round-trip), and each server-side layer should be able
to defend itself even if the other layer were bypassed.

**Q: What happens if the ml-service is down when a request comes in?**
The backend's `fetch` call to the ml-service fails or returns non-2xx;
the route catches that and throws `ApiError(502, ...)`, which the
centralized error handler turns into a clean `502` response with a real
message — not a crash, not a hung request, not a leaked stack trace.

**Q: What happens under concurrent users?**
Each request is independent — there's no shared mutable state on the
backend beyond the database connection pool Mongoose manages internally.
The main real constraint is the ml-service: PyTorch inference on CPU is
single-threaded-ish per request, so many concurrent requests would queue
up behind each other rather than parallelize well. That's a genuine,
known scaling limit — see the scaling section below.

**Q: How would you extend this to video?**
Sample frames at some interval (not every frame — that's expensive and
mostly redundant), run each sampled frame through the existing `/predict`
pipeline, and aggregate (e.g., flag the video if any contiguous run of
frames is confidently FAKE, rather than a simple majority vote, since a
manipulated *segment* is the realistic threat model, not a manipulated
*majority* of frames). This is a genuinely bigger feature, not a small
tweak — it needs frame extraction, temporal aggregation logic, and a
much longer processing time per submission, so it belongs in a proper
async job model (see "Redis rejected" below) rather than a synchronous
request/response.

**Q: Why didn't you add Redis or a job queue?**
Because everything currently in the product is synchronous, single-image
analysis that resolves in a reasonable time on CPU. A queue solves a
problem this project doesn't have yet. If video or batch analysis were
added, *that* would be the point to introduce one — async job submission
with a status-polling or webhook pattern — not before there's an actual
long-running task to manage.

---

## Machine learning

**Q: Why EfficientNet-B3?**
Inherited from the original model training, not chosen during this
rebuild — but it's a defensible choice on its own merits: strong
accuracy-per-parameter tradeoff among CNN backbones, well-supported in
`torchvision`, and small enough (single-digit millions of parameters) for
CPU inference to be practical for one-image-at-a-time use.

**Q: What is EWC (Elastic Weight Consolidation), and why use it across
training phases?**
EWC is a continual-learning technique that penalizes changes to weights
that were important for previously-learned tasks, based on their
estimated importance (via the Fisher information matrix). It's used when
training happens in phases — e.g., adding new data or refining on a
harder subset — to reduce "catastrophic forgetting," where a network
gets better at the new phase's data but quietly gets worse at what it
already knew.

**Q: How is the confidence score calculated?**
The model has one sigmoid output. Its value *is* the real-probability;
`fake_score = 1 - real_score`. The reported "confidence" is whichever of
those two ends up being the verdict's own score (e.g., if the verdict is
FAKE, confidence is `fake_score`). There's no separate confidence-estimation
model — it's the classifier's own output, directly.

**Q: Sigmoid output vs. two-class softmax — why does it matter which?**
They're mathematically similar for binary classification, but they're
*not* interchangeable without care: a sigmoid model's single output
means "probability of class A"; a softmax model's two outputs are
"probability of class A" and "probability of class B" as separate
numbers that happen to sum to 1. Silently assuming the wrong one (e.g.,
treating a sigmoid output as if index 0 vs. 1 mattered) can flip
predictions without any code crashing to tell you. This is called out
explicitly in `model.py`'s docstring for exactly that reason — it's a
real, easy-to-make mistake.

**Q: Why Grad-CAM and not another explainability method (SHAP, LIME,
integrated gradients)?**
Grad-CAM is specifically suited to CNNs and produces a spatial heatmap —
exactly the kind of explanation that's intuitive for an *image*
classification task ("where did it look"). SHAP/LIME are more
model-agnostic but produce feature-importance explanations that don't
map as naturally onto "which pixels mattered" for a vision task, and are
typically far more expensive to compute per-prediction.

**Q: How would you validate that the ELA/Ghost/DCT thresholds are actually
meaningful?**
Honestly — right now they aren't independently validated; they're
inherited cutoffs from the original prototype, and the project says so
explicitly everywhere those signals appear. The real way to validate them
would be running them across a large labeled dataset of known-edited vs.
known-authentic images, plotting each metric's distribution split by
label, and picking a threshold that actually separates the distributions
(e.g., via ROC analysis on that single metric) — the same rigor the
`eval/` pipeline applies to the neural model, just not yet applied to
these heuristics.

---

## Forensics / explainability honesty

**Q: How do you evaluate false positives?**
With the `eval/` pipeline, on a labeled held-out set: the confusion
matrix's false-positive rate is exactly "authentic images the model
called fake." Without a labeled test set, you can't rigorously answer
this at all — which is why the project doesn't claim a false-positive
rate anywhere without one.

**Q: Does the model actually "look at" skin texture / color channels /
lighting when deciding fake vs. real?**
No — and this is worth being direct about in an interview, because it's
exactly the kind of question meant to catch overclaiming. The classifier
is a single-output CNN; it doesn't expose or compute separable "skin
texture score" or "lighting consistency" outputs. What this project
computes as "artifact breakdown" (skin/texture variance, color channel
variance, edge sharpness) are real, honestly-labeled pixel statistics —
but they're computed independently of the model, not extracted from its
decision process, and the UI says so.

**Q: Why does every heuristic card have a disclaimer? Isn't that just
covering yourself?**
It's the direct fix for a real problem found in the original version of
this project: a function that generated specific, confident-sounding
claims ("unnaturally polished skin," "sharpness inconsistency") that
weren't actually backed by validated detectors. The disclaimer isn't
legal cover — it's the accurate description of what the number is.
Removing it wouldn't make the underlying measurement any more valid; it
would just make the UI lie about it more confidently.

---

## Security

**Q: How do you prevent malicious uploads?**
Mimetype allowlist (jpg/png/webp/bmp only) checked both client-side and
server-side, a 15MB size cap enforced independently at three layers (see
System Design above), and files are never written to disk on the
backend — multer uses `memoryStorage`, so the buffer is forwarded
directly and garbage-collected after the request, not persisted as a
file an attacker could later reference.

**Q: Why is authentication optional instead of required?**
Because the product's actual shape doesn't require an account to get
value — matching the original single-user tool. Optional auth means
anonymous use still works, and logging in is additive (scopes your
history), not a gate in front of the core feature.

**Q: What happens if the JWT secret leaks?**
Anyone with it could mint valid tokens for any user ID. The mitigation
is standard: secrets live in environment variables (never committed —
`.env` is gitignored, `.env.example` only has a placeholder), and the
deployment docs call out generating a real random secret
(`openssl rand -hex 32`) rather than reusing the example value.

**Q: Why rate-limit specifically the upload routes, and not the whole API?**
Because those are the expensive ones — each one triggers real model
inference or real image processing on the ml-service. Rate-limiting the
health check or the auth routes at the same strictness would just be
friction with no resource-protection benefit.

---

## Scaling

**Q: How do you handle a 40MB+ model file in production?**
It's never baked into the Docker image — `docker-compose.yml` bind-mounts
`ml-service/models/` from the host, so swapping checkpoints doesn't
require an image rebuild, and the image itself stays small. In a real
multi-host deployment, the natural next step is object storage (S3/R2)
with a download-on-container-start step, rather than either baking it in
or relying on a shared filesystem mount.

**Q: How would this work with thousands of concurrent users?**
The Node gateway scales horizontally easily (stateless, behind a load
balancer). The real bottleneck is the ml-service: CPU inference doesn't
parallelize well under heavy concurrent load. The realistic path is
running multiple ml-service replicas behind a simple load balancer (or a
managed autoscaling group), and if volume justified it, moving to
batched GPU inference — but that's a real infrastructure and cost
decision, not something to build speculatively before there's actual
load to justify it.

**Q: GPU or CPU, and why?**
CPU, deliberately — see `DEPLOYMENT.md`. Single-image, on-demand
inference on EfficientNet-B3 is fast enough on CPU that a GPU instance
would be pure cost with no user-facing benefit at this project's actual
scale. GPU only starts making sense with batched throughput requirements.

---

## Testing

**Q: Why mock the database instead of testing against a real one?**
Speed and CI simplicity — mocking Mongoose models means tests run in
milliseconds with no external process to start. The tradeoff is real:
mocks don't catch a genuinely wrong Mongoose query or a schema mismatch
the way an integration test against a real (even in-memory) MongoDB
would. For this project's size, that tradeoff was worth it; for a bigger
one, I'd add a smaller number of true integration tests on top of the
mocked unit tests, not replace them.

**Q: Tell me about a real bug your tests caught.**
Two, both genuinely caught by running tests, not by reading code:
(1) `RadialGauge` clamped its visual ring to a valid range but not the
percentage *text* next to it — a value of 1.5 would show a full ring
alongside the text "150%". (2) A missing test-cleanup step meant
`document.querySelector` in one test was silently matching a DOM element
left over from an earlier, unmounted test's render — three tests were
technically "passing" against the wrong element until that was found and
fixed once, centrally, in the test setup file.

**Q: Why did you refactor `predict.py` to use `Depends(get_model)` instead
of calling `get_model()` directly?**
Purely for testability. FastAPI's dependency-override mechanism only
works on parameters injected via `Depends()` — calling a function
directly inside a route body can't be swapped out in a test. That one
change made it possible to test the `/predict` endpoint's actual
contract (validation, response shape, error handling) with a stub model,
instead of needing a real 40MB checkpoint just to run CI.

---

## Rapid-fire "why X not Y"

- **Node/Express gateway vs. a single Python (FastAPI/Django) full-stack
  app**: keeps inference and everything else independently scalable and
  deployable, and reflects a genuine, common industry pattern of polyglot
  services with clear ownership boundaries.
- **MongoDB vs. PostgreSQL**: document shape fits an analysis record
  naturally; this wasn't a case with only one right answer, just a
  reasonable fit for semi-structured, nested result data.
- **REST vs. GraphQL**: the API surface is small and doesn't have the
  over-fetching/under-fetching problem GraphQL solves — REST is simpler
  and sufficient here.
- **JWT vs. server-side sessions**: stateless, no session store to run or
  scale; the tradeoff (can't instantly revoke a token before it expires)
  is acceptable for this project's stakes.
- **Docker Compose vs. Kubernetes**: four services on one host is
  Compose's exact use case; Kubernetes solves orchestration problems
  (multi-node scheduling, rolling deploys across a cluster) this project
  doesn't have.
- **Hand-rolled scroll-reveal/radial-gauge vs. a UI/animation library**:
  each was small enough (~15-40 lines) to implement directly with native
  browser APIs (`IntersectionObserver`, SVG) — adding a dependency for
  something that size would be net-negative (bundle size, one more
  package to keep updated) for no real capability gained.
