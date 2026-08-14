import { WebClient } from "@slack/web-api";
import { Tool } from "@modelcontextprotocol/sdk/types.js";
import "dotenv/config";
import {
    sanitizeOutboundText,
    validateDeploymentStatus,
    validateOptionalString,
    validateProjectName,
    validateSlackChannelId,
    validateSlackMessage,
} from "../security/index.js";

const slack = new WebClient(process.env.SLACK_BOT_TOKEN);
const defaultChannelId = process.env.SLACK_CHANNEL_ID;

export function registerSlackTools(): Tool[] {
    return [
        {
            name: "send_slack_notification",
            description: "Sends a generic notification message to a Slack channel.",
            inputSchema: {
                type: "object",
                properties: {
                    channel_id: { type: "string", description: "The Slack channel ID." },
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
    switch (name) {
        case "send_slack_notification":
            return await sendSlackNotification(args.channel_id, args.message);
        case "notify_deployment_status":
            return await notifyDeploymentStatus(args.project, args.status, args.details);
        default:
            return null;
    }
}

async function sendSlackNotification(channelId: string | undefined, message: string) {
    const validatedChannelId = validateSlackChannelId(channelId) || defaultChannelId;
    if (!validatedChannelId) {
        throw new Error("Slack Channel ID is required (via argument or env SLACK_CHANNEL_ID).");
    }

    const validatedMessage = validateSlackMessage(message);
    const safeMessage = sanitizeOutboundText(validatedMessage, "message");

    try {
        await slack.chat.postMessage({
            channel: validatedChannelId,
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
    const validatedDetails = validateOptionalString(details, "details", 4000);

    const emoji = validatedStatus === "success" ? "✅" : "❌";
    const rawMessage = `${emoji} *Deployment ${validatedStatus.toUpperCase()}* for project *${validatedProject}*\n${validatedDetails || ""}`;
    const safeMessage = sanitizeOutboundText(rawMessage, "details");

    return await sendSlackNotification(defaultChannelId, safeMessage);
}
