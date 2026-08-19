import { beforeEach, describe, expect, it, vi } from "vitest";

const octokitMocks = vi.hoisted(() => ({
    paginate: vi.fn(),
    pullsGet: vi.fn(),
    listFiles: vi.fn(),
    listWorkflowRunsForRepo: vi.fn(),
    createComment: vi.fn(),
    createIssue: vi.fn(),
}));

vi.mock("@octokit/rest", () => ({
    Octokit: class {
        paginate = octokitMocks.paginate;
        pulls = { get: octokitMocks.pullsGet, listFiles: octokitMocks.listFiles };
        actions = { listWorkflowRunsForRepo: octokitMocks.listWorkflowRunsForRepo };
        issues = { createComment: octokitMocks.createComment, create: octokitMocks.createIssue };
    },
}));

import { handlePRToolCall, registerPRTools } from "./pr-tools.js";

describe("registerPRTools", () => {
    it("exposes analysis and template tools", () => {
        expect(registerPRTools().map((tool) => tool.name)).toEqual([
            "analyze_file_changes",
            "suggest_template",
        ]);
    });
});

describe("handlePRToolCall", () => {
    beforeEach(() => {
        octokitMocks.paginate.mockReset();
    });

    it("returns null for unknown tools", async () => {
        await expect(handlePRToolCall("not_a_tool", {})).resolves.toBeNull();
    });

    it("rejects repos outside the allowlist", async () => {
        await expect(
            handlePRToolCall("analyze_file_changes", {
                owner: "acme",
                repo: "private-other",
                pull_number: 1,
            })
        ).rejects.toThrow(/Access denied/);
    });

    it("summarizes changed files and tags", async () => {
        octokitMocks.paginate.mockResolvedValue([
            { filename: "src/app.ts", status: "modified", additions: 4, deletions: 1 },
            { filename: "src/app.test.ts", status: "added", additions: 10, deletions: 0 },
            { filename: "README.md", status: "modified", additions: 2, deletions: 0 },
        ]);

        const result = await handlePRToolCall("analyze_file_changes", {
            owner: "acme",
            repo: "web-app",
            pull_number: "12",
        });

        const analysis = JSON.parse(result.content[0].text);
        expect(analysis.summary).toContain("PR #12");
        expect(analysis.summary).toContain("src/app.ts");
        expect(analysis.tags).toEqual({
            tests: true,
            docs: true,
            frontend: false,
            backend: true,
        });
    });

    it("suggests templates from analysis tags", async () => {
        const analysis = JSON.stringify({
            summary: "frontend and backend change",
            tags: { frontend: true, backend: true, docs: false, tests: true },
        });

        const result = await handlePRToolCall("suggest_template", { analysis });
        expect(result.content[0].text).toContain("Full Stack Feature Template");
        expect(result.content[0].text).toContain("Test Coverage Checklist");
    });

    it.each([
        [{ frontend: true, backend: false, docs: false, tests: false }, "UI/UX Improvement Template"],
        [{ frontend: false, backend: true, docs: false, tests: false }, "Backend API/Logic Template"],
        [{ frontend: false, backend: false, docs: true, tests: false }, "Documentation Update Template"],
        [{ frontend: false, backend: false, docs: false, tests: false }, "Default PR Template"],
    ])("selects the matching template for %j", async (tags, expected) => {
        const result = await handlePRToolCall("suggest_template", {
            analysis: JSON.stringify({ summary: "changes", tags }),
        });
        expect(result.content[0].text).toContain(expected);
    });

    it("includes optional project context", async () => {
        const result = await handlePRToolCall("suggest_template", {
            analysis: JSON.stringify({
                summary: "docs only",
                tags: { frontend: false, backend: false, docs: true, tests: false },
            }),
            project_context: "Keep the changelog updated.",
        });
        expect(result.content[0].text).toContain("Keep the changelog updated.");
    });

    it("rejects shapeless analysis JSON instead of crashing", async () => {
        await expect(
            handlePRToolCall("suggest_template", { analysis: '{"summary":"ok"}' })
        ).rejects.toThrow(/analysis.tags must be an object/);
    });

    it("rejects analysis JSON that is not an object", async () => {
        await expect(
            handlePRToolCall("suggest_template", { analysis: "[]" })
        ).rejects.toThrow(/analysis must be a JSON object/);

        await expect(
            handlePRToolCall("suggest_template", { analysis: "null" })
        ).rejects.toThrow(/analysis must be a JSON object/);
    });

    it("rejects analysis tags that are an array", async () => {
        await expect(
            handlePRToolCall("suggest_template", {
                analysis: JSON.stringify({ summary: "ok", tags: [] }),
            })
        ).rejects.toThrow(/analysis.tags must be an object/);
    });

    it("rejects invalid analysis JSON", async () => {
        await expect(
            handlePRToolCall("suggest_template", { analysis: "not-json" })
        ).rejects.toThrow(/valid JSON/);
    });

    it("wraps GitHub failures when analyzing file changes", async () => {
        octokitMocks.paginate.mockRejectedValue(new Error("rate limited"));

        await expect(
            handlePRToolCall("analyze_file_changes", {
                owner: "acme",
                repo: "web-app",
                pull_number: 12,
            })
        ).rejects.toThrow(/Failed to analyze PR: rate limited/);
    });
});
