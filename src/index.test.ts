import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@modelcontextprotocol/sdk/server/stdio.js", () => ({
    StdioServerTransport: class {
        async start() {}
        async close() {}
        send() {
            return Promise.resolve();
        }
    },
}));

import {
    CallToolRequestSchema,
    GetPromptRequestSchema,
    ListPromptsRequestSchema,
    ListResourcesRequestSchema,
    ListToolsRequestSchema,
    ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { registerRequestHandlers, startServer } from "./index.js";

type Handler = (request?: { params?: Record<string, unknown> }) => Promise<any>;

function createFakeServer() {
    const handlers = new Map<unknown, Handler>();
    return {
        handlers,
        setRequestHandler(schema: unknown, handler: Handler) {
            handlers.set(schema, handler);
        },
    };
}

describe("registerRequestHandlers", () => {
    const fakeServer = createFakeServer();
    registerRequestHandlers(fakeServer);

    function handlerFor(schema: unknown): Handler {
        const handler = fakeServer.handlers.get(schema);
        if (!handler) {
            throw new Error("Expected a request handler to be registered.");
        }
        return handler;
    }

    it("lists resources, tools, and prompts", async () => {
        await expect(handlerFor(ListResourcesRequestSchema)()).resolves.toMatchObject({
            resources: [{ uri: "team://config/guidelines" }, { uri: "team://config/escalation" }],
        });

        const tools = await handlerFor(ListToolsRequestSchema)();
        expect(tools.tools.map((tool: { name: string }) => tool.name)).toEqual([
            "analyze_file_changes",
            "suggest_template",
            "analyze_ci_results",
            "update_pr_status",
            "send_slack_notification",
            "notify_deployment_status",
            "create_follow_up_issue",
        ]);

        await expect(handlerFor(ListPromptsRequestSchema)()).resolves.toMatchObject({
            prompts: [{ name: "suggest-pr-template" }, { name: "analyze-ci-failure" }],
        });
    });

    it("reads a resource by URI", async () => {
        const result = await handlerFor(ReadResourceRequestSchema)({
            params: { uri: "team://config/guidelines" },
        });
        expect(result.contents[0].text).toContain("CI must pass");
    });

    it("dispatches tool calls", async () => {
        const result = await handlerFor(CallToolRequestSchema)({
            params: { name: "not_a_real_tool", arguments: {} },
        });
        expect(result.isError).toBe(true);
        expect(result.content[0].text).toContain("Tool not found");
    });

    it("builds prompts and sanitizes prompt errors", async () => {
        const prompt = await handlerFor(GetPromptRequestSchema)({
            params: {
                name: "suggest-pr-template",
                arguments: { analysis: "changed src/app.ts token ghp_abcdefghijklmnopqrstuvwxyz123456" },
            },
        });
        expect(prompt.messages[0].content.text).toContain("changed src/app.ts");
        expect(prompt.messages[0].content.text).toContain("[REDACTED]");
        expect(prompt.messages[0].content.text).not.toContain("ghp_abcdefghijklmnopqrstuvwxyz123456");

        const missingArgs = handlerFor(GetPromptRequestSchema)({
            params: { name: "suggest-pr-template" },
        });
        await expect(missingArgs).rejects.toThrow(/analysis must be a non-empty string/);

        await expect(
            handlerFor(GetPromptRequestSchema)({
                params: { name: "missing" },
            })
        ).rejects.toThrow(/Prompt not found: missing/);
    });
});

describe("startServer", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("starts without connecting to process stdin", async () => {
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

        await startServer();

        expect(errorSpy).toHaveBeenCalledWith("MCP PR Workflow Server running on stdio");
    });
});
