import { Octokit } from "@octokit/rest";
import { Tool } from "@modelcontextprotocol/sdk/types.js";
import "dotenv/config";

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
    switch (name) {
        case "analyze_ci_results":
            return await analyzeCIResults(args.owner, args.repo, args.pull_number);
        case "update_pr_status":
            return await updatePRStatus(args.owner, args.repo, args.pull_number, args.message);
        default:
            return null;
    }
}

async function analyzeCIResults(owner: string, repo: string, pullNumber: number) {
    try {
        const { data: pull } = await octokit.pulls.get({
            owner,
            repo,
            pull_number: pullNumber,
        });

        const { data: runs } = await octokit.actions.listWorkflowRunsForRepo({
            owner,
            repo,
            branch: pull.head.ref,
            event: "pull_request",
        });

        const recentRuns = runs.workflow_runs.slice(0, 5);
        const summaryList = recentRuns
            .map((run) => `- ${run.name}: ${run.conclusion || run.status} (${run.html_url})`)
            .join("\n");

        const summary = `CI results for PR #${pullNumber} in ${owner}/${repo}:
${summaryList || "No recent workflow runs found."}`;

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

async function updatePRStatus(owner: string, repo: string, pullNumber: number, message: string) {
    try {
        await octokit.issues.createComment({
            owner,
            repo,
            issue_number: pullNumber,
            body: message,
        });

        return {
            content: [
                {
                    type: "text",
                    text: `Successfully added status update to PR #${pullNumber}`,
                },
            ],
        };
    } catch (error: any) {
        throw new Error(`Failed to update PR status: ${error.message}`);
    }
}
