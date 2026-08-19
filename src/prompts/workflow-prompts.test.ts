import { describe, expect, it } from "vitest";
import { handleGetPrompt, registerPrompts } from "./workflow-prompts.js";

describe("handleGetPrompt", () => {
    it("registers the workflow prompts", () => {
        expect(registerPrompts().map((prompt) => prompt.name)).toEqual([
            "suggest-pr-template",
            "analyze-ci-failure",
        ]);
    });

    it("builds a template prompt from analysis", async () => {
        const result = await handleGetPrompt("suggest-pr-template", {
            analysis: "changed src/app.ts",
        });
        expect(result.messages[0].content.text).toContain("changed src/app.ts");
        expect(result.messages[0].content.text).toContain("---");
    });

    it("builds a CI failure prompt", async () => {
        const result = await handleGetPrompt("analyze-ci-failure", {
            ci_summary: "Lint failed",
        });
        expect(result.messages[0].content.text).toContain("Lint failed");
    });

    it("fails clearly when arguments are omitted", async () => {
        await expect(handleGetPrompt("suggest-pr-template")).rejects.toThrow(/analysis must be a non-empty string/);
        await expect(handleGetPrompt("analyze-ci-failure", {})).rejects.toThrow(/ci_summary/);
    });

    it("rejects unknown prompts", async () => {
        await expect(handleGetPrompt("missing")).rejects.toThrow(/Prompt not found/);
    });
});
