import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach } from "vitest";
import { markStylesChecked } from "./src/internal/stylesCheck";

// jsdom does not apply CSS Modules, so the stylesheet sentinel is never there.
// Tests of the check itself reset it (stylesCheck.test.ts).
beforeEach(() => markStylesChecked());
afterEach(() => cleanup());
