import { expect, it } from "vitest";
import { isOptimizableEditorialImage } from "./editorial-images";

it("uses the optimizer for local artwork and canonical Hygraph asset URLs", () => {
  expect(isOptimizableEditorialImage("/images/editorial/ruins.webp")).toBe(true);
  expect(isOptimizableEditorialImage("https://us-west-2.graphassets.com/project/asset")).toBe(true);
  expect(isOptimizableEditorialImage("https://us-west-2.graphassets.com/project/asset?signature=temporary")).toBe(false);
  expect(isOptimizableEditorialImage("https://other.example.test/asset.webp")).toBe(false);
  expect(isOptimizableEditorialImage("//other.example.test/asset.webp")).toBe(false);
});
