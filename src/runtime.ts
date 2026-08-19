import { handlePRToolCall } from "./tools/pr-tools.js";
import { handleCIToolCall } from "./tools/ci-tools.js";
import { handleSlackToolCall } from "./tools/slack-tools.js";
import { handleIssueToolCall } from "./tools/issue-tools.js";
import { getAllowedRepos, sanitizeToolResponse, validateSlackChannelId } from "./security/index.js";

function assertRequiredEnv(name: string): void {
    if (!process.env[name]?.trim()) {
        throw new Error(`${name} must be configured before starting the server.`);
    }
}

export function assertStartupConfiguration(): void {
    assertRequiredEnv("GITHUB_TOKEN");
    assertRequiredEnv("SLACK_BOT_TOKEN");
    assertRequiredEnv("SLACK_CHANNEL_ID");
    if (!validateSlackChannelId(process.env.SLACK_CHANNEL_ID)) {
        throw new Error("SLACK_CHANNEL_ID must be a Slack channel ID such as C12345678.");
    }
    getAllowedRepos();
}

export async function dispatchToolCall(name: string, args: unknown) {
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
                    text: sanitizeToolResponse(`Error: ${error.message}`),
                },
            ],
            isError: true,
        };
    }
}
