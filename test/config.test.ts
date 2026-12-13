import { test, expect } from "vitest";
import pkg from "../package.json";
test("проект игры", () => expect(pkg.name).toBe("nizhe"));
