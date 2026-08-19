import { WebClient } from "@slack/web-api";
import { Tool } from "@modelcontextprotocol/sdk/types.js";
import "dotenv/config";
import {
    MAX_SLACK_MESSAGE_LENGTH,
    resolveSlackChannel,
    sanitizeOutboundText,
    validateDeploymentStatus,
    validateOptionalString,
    validateProjectName,
    validateSlackChannelId,
    validateSlackMessage,
} from "../security/index.js";

const slack = new WebClient(process.env.SLACK_BOT_TOKEN);

export function registerSlackTools(): Tool[] {
    return [
        {
            name: "send_slack_notification",
            description: "Sends a generic notification message to the configured Slack channel.",
            inputSchema: {
                type: "object",
                properties: {
                    channel_id: { type: "string", description: "Must match SLACK_CHANNEL_ID when provided." },
                    message: { type: "string", description: "The message to send." },
                },
                required: ["message"],
            },
        },
        {
            name: "notify_deployment_status",
            description: "Sends a formatted deployment status message (success/failure) to Slack.",
            inputSchema: {
                type: "object",
                properties: {
                    project: { type: "string" },
                    status: { type: "string", enum: ["success", "failure"] },
                    details: { type: "string" },
                },
                required: ["project", "status"],
            },
        },
    ];
}

export async function handleSlackToolCall(name: string, args: any) {
    const toolArgs = args ?? {};
    switch (name) {
        case "send_slack_notification":
            return await sendSlackNotification(toolArgs.channel_id, toolArgs.message);
        case "notify_deployment_status":
            return await notifyDeploymentStatus(toolArgs.project, toolArgs.status, toolArgs.details);
        default:
            return null;
    }
}

async function sendSlackNotification(channelId: string | undefined, message: string) {
    const requestedChannelId = validateSlackChannelId(channelId);
    const resolvedChannelId = resolveSlackChannel(requestedChannelId);
    const validatedMessage = validateSlackMessage(message);
    const safeMessage = sanitizeOutboundText(validatedMessage, "message");

    try {
        await slack.chat.postMessage({
            channel: resolvedChannelId,
            text: safeMessage,
        });

        return {
            content: [
                {
                    type: "text",
                    text: "Successfully sent Slack notification.",
                },
            ],
        };
    } catch (error: any) {
        throw new Error(`Failed to send Slack notification: ${error.message}`);
    }
}

async function notifyDeploymentStatus(project: string, status: string, details?: string) {
    const validatedProject = validateProjectName(project);
    const validatedStatus = validateDeploymentStatus(status);

    const emoji = validatedStatus === "success" ? "✅" : "❌";
    const header = `${emoji} *Deployment ${validatedStatus.toUpperCase()}* for project *${validatedProject}*\n`;
    const maxDetailsLength = Math.max(0, MAX_SLACK_MESSAGE_LENGTH - header.length);
    const validatedDetails = validateOptionalString(details, "details", maxDetailsLength);
    const rawMessage = `${header}${validatedDetails || ""}`;

    return await sendSlackNotification(undefined, rawMessage);
}
