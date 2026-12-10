import { describe, expect, it } from "vitest";

import { en } from "./en";
import { pt } from "./pt";

type Leaf = { path: string; kind: string; value: unknown };

/** Flattens a message tree into "ns.key.sub" leaves (strings / functions). */
function leaves(node: unknown, path: string): Leaf[] {
  if (node !== null && typeof node === "object" && !Array.isArray(node)) {
    return Object.entries(node as Record<string, unknown>).flatMap(
      ([key, child]) => leaves(child, path ? `${path}.${key}` : key),
    );
  }
  return [
    { path, kind: Array.isArray(node) ? "array" : typeof node, value: node },
  ];
}

const NAMESPACES = Object.keys(en) as (keyof typeof en)[];

describe("app messages", () => {
  it("has the same namespaces in every locale", () => {
    expect(Object.keys(pt).sort()).toEqual([...NAMESPACES].sort());
  });

  for (const ns of NAMESPACES)
    describe(`namespace ${ns}`, () => {
      const enLeaves = leaves(en[ns], ns);
      const ptLeaves = leaves(pt[ns], ns);

      it("has identical keys in en and pt", () => {
        expect(ptLeaves.map((leaf) => leaf.path).sort()).toEqual(
          enLeaves.map((leaf) => leaf.path).sort(),
        );
      });

      it("has the same value kind for every key", () => {
        const ptKinds = new Map(ptLeaves.map((leaf) => [leaf.path, leaf.kind]));
        for (const leaf of enLeaves) {
          expect(ptKinds.get(leaf.path), leaf.path).toBe(leaf.kind);
        }
      });

      it("only holds non-empty strings and functions", () => {
        for (const leaf of [...enLeaves, ...ptLeaves]) {
          expect(["string", "function"], leaf.path).toContain(leaf.kind);
          if (typeof leaf.value === "string") {
            expect(leaf.value.trim(), leaf.path).not.toBe("");
          }
        }
      });

      it("has functions with the same arity in en and pt", () => {
        const ptByPath = new Map(
          ptLeaves.map((leaf) => [leaf.path, leaf.value]),
        );
        for (const leaf of enLeaves) {
          if (typeof leaf.value !== "function") continue;
          const ptValue = ptByPath.get(leaf.path);
          expect(typeof ptValue, leaf.path).toBe("function");
          expect(
            (ptValue as (...args: never[]) => unknown).length,
            leaf.path,
          ).toBe(leaf.value.length);
        }
      });
    });
});
