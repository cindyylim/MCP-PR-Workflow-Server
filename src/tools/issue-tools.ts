import { Octokit } from "@octokit/rest";
import { Tool } from "@modelcontextprotocol/sdk/types.js";
import "dotenv/config";
import {
    assertRepoAllowed,
    sanitizeOutboundText,
    validateIssueBody,
    validateIssueTitle,
    validateRepoRef,
} from "../security/index.js";

const octokit = new Octokit({
    auth: process.env.GITHUB_TOKEN,
});

export function registerIssueTools(): Tool[] {
    return [
        {
            name: "create_follow_up_issue",
            description: "Creates a follow-up GitHub issue for tasks identified during the PR process.",
            inputSchema: {
                type: "object",
                properties: {
                    owner: { type: "string" },
                    repo: { type: "string" },
                    title: { type: "string" },
                    body: { type: "string" },
                },
                required: ["owner", "repo", "title"],
            },
        },
    ];
}

export async function handleIssueToolCall(name: string, args: any) {
    const toolArgs = args ?? {};
    if (name === "create_follow_up_issue") {
        return await createFollowUpIssue(toolArgs.owner, toolArgs.repo, toolArgs.title, toolArgs.body);
    }
    return null;
}

async function createFollowUpIssue(
    owner: string,
    repo: string,
    title: string,
    body?: string
) {
    const repoRef = validateRepoRef(owner, repo);
    const validatedTitle = validateIssueTitle(title);
    const validatedBody = validateIssueBody(body);
    assertRepoAllowed(repoRef.owner, repoRef.repo);

    const safeTitle = sanitizeOutboundText(validatedTitle, "title");
    const safeBody = validatedBody
        ? sanitizeOutboundText(validatedBody, "body")
        : undefined;

    try {
        const { data: issue } = await octokit.issues.create({
            owner: repoRef.owner,
            repo: repoRef.repo,
            title: safeTitle,
            body: safeBody,
        });

        return {
            content: [
                {
                    type: "text",
                    text: `Successfully created follow-up issue: ${issue.html_url}`,
                },
            ],
        };
    } catch (error: any) {
        throw new Error(`Failed to create issue: ${error.message}`);
    }
}
