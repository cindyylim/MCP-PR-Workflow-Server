import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
    CallToolRequestSchema,
    ListResourcesRequestSchema,
    ListToolsRequestSchema,
    ReadResourceRequestSchema,
    ListPromptsRequestSchema,
    GetPromptRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { registerPRTools } from "./tools/pr-tools.js";
import { registerCITools } from "./tools/ci-tools.js";
import { registerSlackTools } from "./tools/slack-tools.js";
import { registerIssueTools } from "./tools/issue-tools.js";
import { registerResources, handleReadResource } from "./resources/team-resources.js";
import { registerPrompts, handleGetPrompt } from "./prompts/workflow-prompts.js";
import { sanitizeToolResponse } from "./security/index.js";
import { assertStartupConfiguration, dispatchToolCall } from "./runtime.js";

type RequestHandlerServer = {
    setRequestHandler(schema: unknown, handler: (...args: any[]) => unknown): void;
};

export function registerRequestHandlers(target: RequestHandlerServer): void {
    target.setRequestHandler(ListResourcesRequestSchema, async () => {
        return {
            resources: registerResources(),
        };
    });

    target.setRequestHandler(ReadResourceRequestSchema, async (request) => {
        return handleReadResource(request.params.uri);
    });

    target.setRequestHandler(ListToolsRequestSchema, async () => {
        return {
            tools: [
                ...registerPRTools(),
                ...registerCITools(),
                ...registerSlackTools(),
                ...registerIssueTools(),
            ],
        };
    });

    target.setRequestHandler(CallToolRequestSchema, async (request) => {
        const { name, arguments: args } = request.params;
        return dispatchToolCall(name, args);
    });

    target.setRequestHandler(ListPromptsRequestSchema, async () => {
        return {
            prompts: registerPrompts(),
        };
    });

    target.setRequestHandler(GetPromptRequestSchema, async (request) => {
        try {
            return await handleGetPrompt(request.params.name, request.params.arguments ?? {});
        } catch (error: any) {
            throw new Error(sanitizeToolResponse(error.message));
        }
    });
}

const server = new Server(
    {
        name: "mcp-pr-workflow-server",
        version: "1.0.0",
    },
    {
        capabilities: {
            resources: {},
            tools: {},
            prompts: {},
        },
    }
);

registerRequestHandlers(server);

export async function startServer(): Promise<void> {
    assertStartupConfiguration();

    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("MCP PR Workflow Server running on stdio");
}

if (process.env.VITEST !== "true") {
    startServer().catch((error) => {
        console.error("Fatal error in main():", error);
        process.exit(1);
    });
}
