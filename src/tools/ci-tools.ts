import { Octokit } from "@octokit/rest";
import { Tool } from "@modelcontextprotocol/sdk/types.js";
import "dotenv/config";
import {
    assertRepoAllowed,
    sanitizeOutboundText,
    sanitizeToolResponse,
    validatePrCommentMessage,
    validatePullNumber,
    validateRepoRef,
} from "../security/index.js";

const octokit = new Octokit({
    auth: process.env.GITHUB_TOKEN,
});

export function registerCITools(): Tool[] {
    return [
        {
            name: "analyze_ci_results",
            description: "Analyzes GitHub Actions workflow runs for a PR and provides a formatted summary.",
            inputSchema: {
                type: "object",
                properties: {
                    owner: { type: "string" },
                    repo: { type: "string" },
                    pull_number: { type: "number" },
                },
                required: ["owner", "repo", "pull_number"],
            },
        },
        {
            name: "update_pr_status",
            description: "Updates a pull request with CI results or other process updates.",
            inputSchema: {
                type: "object",
                properties: {
                    owner: { type: "string" },
                    repo: { type: "string" },
                    pull_number: { type: "number" },
                    message: { type: "string" },
                },
                required: ["owner", "repo", "pull_number", "message"],
            },
        },
    ];
}

export async function handleCIToolCall(name: string, args: any) {
    const toolArgs = args ?? {};
    switch (name) {
        case "analyze_ci_results":
            return await analyzeCIResults(toolArgs.owner, toolArgs.repo, toolArgs.pull_number);
        case "update_pr_status":
            return await updatePRStatus(toolArgs.owner, toolArgs.repo, toolArgs.pull_number, toolArgs.message);
        default:
            return null;
    }
}

async function analyzeCIResults(owner: string, repo: string, pullNumber: number) {
    const repoRef = validateRepoRef(owner, repo);
    const validatedPullNumber = validatePullNumber(pullNumber);
    assertRepoAllowed(repoRef.owner, repoRef.repo);

    try {
        const { data: pull } = await octokit.pulls.get({
            owner: repoRef.owner,
            repo: repoRef.repo,
            pull_number: validatedPullNumber,
        });

        const { data: runs } = await octokit.actions.listWorkflowRunsForRepo({
            owner: repoRef.owner,
            repo: repoRef.repo,
            branch: pull.head.ref,
            event: "pull_request",
        });

        const matchingRuns = runs.workflow_runs.filter((run) =>
            run.head_sha === pull.head.sha ||
            (Array.isArray(run.pull_requests) &&
                run.pull_requests.some((pr) => pr.number === validatedPullNumber))
        );
        const recentRuns = matchingRuns.slice(0, 5);
        const summaryList = recentRuns
            .map((run) => `- ${run.name}: ${run.conclusion || run.status} (${run.html_url})`)
            .join("\n");

        const summary = sanitizeToolResponse(
            `CI results for PR #${validatedPullNumber} in ${repoRef.owner}/${repoRef.repo}:
${summaryList || "No recent workflow runs found."}`
        );

        return {
            content: [
                {
                    type: "text",
                    text: summary,
                },
            ],
        };
    } catch (error: any) {
        throw new Error(`Failed to analyze CI results: ${error.message}`);
    }
}

async function updatePRStatus(
    owner: string,
    repo: string,
    pullNumber: number,
    message: string
) {
    const repoRef = validateRepoRef(owner, repo);
    const validatedPullNumber = validatePullNumber(pullNumber);
    const validatedMessage = validatePrCommentMessage(message);
    assertRepoAllowed(repoRef.owner, repoRef.repo);

    const safeMessage = sanitizeOutboundText(validatedMessage, "message");

    try {
        await octokit.issues.createComment({
            owner: repoRef.owner,
            repo: repoRef.repo,
            issue_number: validatedPullNumber,
            body: safeMessage,
        });

        return {
            content: [
                {
                    type: "text",
                    text: `Successfully added status update to PR #${validatedPullNumber}`,
                },
            ],
        };
    } catch (error: any) {
        throw new Error(`Failed to update PR status: ${error.message}`);
    }
}
