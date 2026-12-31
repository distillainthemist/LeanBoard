import { expect, it } from "vitest";
import src from "../prompts.ts?raw";

// the popup that opens after a text prompt has its button in focus: the
// press of Return that answered the prompt answered it too, unread
it("Return in a text prompt is spent on that prompt", () => {
  const enter = src.slice(src.indexOf('e.key === "Enter" && document.activeElement === input'));
  expect(enter.slice(0, enter.indexOf("submit();"))).toContain("e.preventDefault()");
});
