import { beforeEach, describe, expect, it, vi } from "vitest";

const slackMocks = vi.hoisted(() => ({
    postMessage: vi.fn(),
}));

vi.mock("@slack/web-api", () => ({
    WebClient: class {
        chat = { postMessage: slackMocks.postMessage };
    },
}));

import { handleSlackToolCall, registerSlackTools } from "./slack-tools.js";

describe("registerSlackTools", () => {
    it("exposes Slack tools", () => {
        expect(registerSlackTools().map((tool) => tool.name)).toEqual([
            "send_slack_notification",
            "notify_deployment_status",
        ]);
    });
});

describe("send_slack_notification", () => {
    beforeEach(() => {
        slackMocks.postMessage.mockReset();
        slackMocks.postMessage.mockResolvedValue({ ok: true });
        process.env.SLACK_CHANNEL_ID = "C12345678";
    });

    it("posts to the configured channel and does not echo the channel ID", async () => {
        const result = await handleSlackToolCall("send_slack_notification", {
            message: "CI failed on PR #42",
        });

        expect(result.content[0].text).toBe("Successfully sent Slack notification.");
        expect(result.content[0].text).not.toContain("C12345678");
        expect(slackMocks.postMessage).toHaveBeenCalledWith({
            channel: "C12345678",
            text: "CI failed on PR #42",
        });
    });

    it("rejects a different channel_id", async () => {
        await expect(
            handleSlackToolCall("send_slack_notification", {
                channel_id: "D99999999",
                message: "secret ping",
            })
        ).rejects.toThrow(/not allowed/);
        expect(slackMocks.postMessage).not.toHaveBeenCalled();
    });

    it("redacts secrets before posting", async () => {
        await handleSlackToolCall("send_slack_notification", {
            message: "token ghp_abcdefghijklmnopqrstuvwxyz123456",
        });

        const posted = slackMocks.postMessage.mock.calls[0][0];
        expect(posted.text).toContain("[REDACTED]");
        expect(posted.text).not.toContain("ghp_abcdefghijklmnopqrstuvwxyz123456");
    });

    it("wraps Slack API failures when posting a message", async () => {
        slackMocks.postMessage.mockRejectedValue(new Error("channel_not_found"));

        await expect(
            handleSlackToolCall("send_slack_notification", {
                message: "CI failed on PR #42",
            })
        ).rejects.toThrow(/Failed to send Slack notification: channel_not_found/);
    });
});

describe("notify_deployment_status", () => {
    beforeEach(() => {
        slackMocks.postMessage.mockReset();
        slackMocks.postMessage.mockResolvedValue({ ok: true });
        process.env.SLACK_CHANNEL_ID = "C12345678";
    });

    it("sends a formatted message to the allowed channel", async () => {
        await handleSlackToolCall("notify_deployment_status", {
            project: "web-app",
            status: "failure",
            details: "rollback complete",
        });

        const posted = slackMocks.postMessage.mock.calls[0][0];
        expect(posted.channel).toBe("C12345678");
        expect(posted.text).toContain("FAILURE");
        expect(posted.text).toContain("web-app");
        expect(posted.text).toContain("rollback complete");
    });

    it("accepts details that fit after the header is added", async () => {
        const details = "x".repeat(1000);
        await expect(
            handleSlackToolCall("notify_deployment_status", {
                project: "web-app",
                status: "success",
                details,
            })
        ).resolves.toMatchObject({
            content: [{ text: "Successfully sent Slack notification." }],
        });
        expect(slackMocks.postMessage.mock.calls[0][0].text.length).toBeLessThan(4000);
    });

    it("rejects details that would exceed the Slack message limit", async () => {
        await expect(
            handleSlackToolCall("notify_deployment_status", {
                project: "web-app",
                status: "success",
                details: "x".repeat(4000),
            })
        ).rejects.toThrow(/maximum length/);
        expect(slackMocks.postMessage).not.toHaveBeenCalled();
    });
});
