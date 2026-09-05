import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Without this, each test's render() leaves its DOM mounted, and later
// tests querying by tag/role/text can silently match a stale element from
// an earlier test instead of their own — exactly the kind of thing that
// looks like a component bug but is actually a missing test-isolation step.
afterEach(() => {
  cleanup();
});
