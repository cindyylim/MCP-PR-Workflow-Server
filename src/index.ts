import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
    CallToolRequestSchema,
    ListResourcesRequestSchema,
    ListResourceTemplatesRequestSchema,
    ListToolsRequestSchema,
    ReadResourceRequestSchema,
    ListPromptsRequestSchema,
    GetPromptRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { registerPRTools, handlePRToolCall } from "./tools/pr-tools.js";
import { registerCITools, handleCIToolCall } from "./tools/ci-tools.js";
import { registerSlackTools, handleSlackToolCall } from "./tools/slack-tools.js";
import { registerIssueTools, handleIssueToolCall } from "./tools/issue-tools.js";
import { registerResources, handleReadResource } from "./resources/team-resources.js";
import { registerPrompts, handleGetPrompt } from "./prompts/workflow-prompts.js";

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

// Register Resources
server.setRequestHandler(ListResourcesRequestSchema, async () => {
    return {
        resources: registerResources(),
    };
});

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    return handleReadResource(request.params.uri);
});

// Register Tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [
            ...registerPRTools(),
            ...registerCITools(),
            ...registerSlackTools(),
            ...registerIssueTools(),
        ],
    };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
        const prResult = await handlePRToolCall(name, args);
        if (prResult) return prResult;

        const ciResult = await handleCIToolCall(name, args);
        if (ciResult) return ciResult;

        const slackResult = await handleSlackToolCall(name, args);
        if (slackResult) return slackResult;

        const issueResult = await handleIssueToolCall(name, args);
        if (issueResult) return issueResult;

        throw new Error(`Tool not found: ${name}`);
    } catch (error: any) {
        return {
            content: [
                {
                    type: "text",
                    text: `Error: ${error.message}`,
                },
            ],
            isError: true,
        };
    }
});

// Register Prompts
server.setRequestHandler(ListPromptsRequestSchema, async () => {
    return {
        prompts: registerPrompts(),
    };
});

server.setRequestHandler(GetPromptRequestSchema, async (request) => {
    return handleGetPrompt(request.params.name, request.params.arguments);
});

async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("MCP PR Workflow Server running on stdio");
}

main().catch((error) => {
    console.error("Fatal error in main():", error);
    process.exit(1);
});
