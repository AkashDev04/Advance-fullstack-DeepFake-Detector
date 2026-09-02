export const openApiSpec = {
  openapi: "3.0.3",
  info: { title: "DeepFake Forensics API", version: "0.3.0" },
  servers: [{ url: "/api" }],
  paths: {
    "/health": { get: { summary: "Health check", responses: { "200": { description: "OK" } } } },
    "/auth/register": { post: { summary: "Register a new user", responses: { "201": { description: "Created" } } } },
    "/auth/login": { post: { summary: "Log in", responses: { "200": { description: "OK" } } } },
    "/analyses": {
      post: { summary: "Upload an image for deepfake analysis", responses: { "201": { description: "Created" } } },
      get: { summary: "List recent analyses", responses: { "200": { description: "OK" } } },
    },
    "/analyses/{id}": {
      get: {
        summary: "Get one analysis",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "OK" }, "404": { description: "Not found" } },
      },
    },
    "/forensics": {
      post: { summary: "Run ELA/JPEG-Ghost/DCT heuristics on an image", responses: { "200": { description: "OK" } } },
    },
  },
};
