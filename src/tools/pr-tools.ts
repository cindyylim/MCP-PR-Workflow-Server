import { Octokit } from "@octokit/rest";
import { Tool } from "@modelcontextprotocol/sdk/types.js";
import "dotenv/config";

const octokit = new Octokit({
    auth: process.env.GITHUB_TOKEN,
});

export function registerPRTools(): Tool[] {
    return [
        {
            name: "analyze_file_changes",
            description: "Analyzes file changes in a GitHub PR to determine the type of changes made.",
            inputSchema: {
                type: "object",
                properties: {
                    owner: { type: "string", description: "The owner of the repository." },
                    repo: { type: "string", description: "The name of the repository." },
                    pull_number: { type: "number", description: "The number of the pull request." },
                },
                required: ["owner", "repo", "pull_number"],
            },
        },
        {
            name: "suggest_template",
            description: "Suggests an optimal PR template based on the analysis of file changes.",
            inputSchema: {
                type: "object",
                properties: {
                    analysis: { type: "string", description: "The analysis string from analyze_file_changes." },
                    project_context: { type: "string", description: "Optional project context/guidelines." },
                },
                required: ["analysis"],
            },
        },
    ];
}

export async function handlePRToolCall(name: string, args: any) {
    switch (name) {
        case "analyze_file_changes":
            return await analyzeFileChanges(args.owner, args.repo, args.pull_number);
        case "suggest_template":
            return await suggestTemplate(args.analysis, args.project_context);
        default:
            return null;
    }
}

async function analyzeFileChanges(owner: string, repo: string, pullNumber: number) {
    try {
        const { data: files } = await octokit.pulls.listFiles({
            owner,
            repo,
            pull_number: pullNumber,
        });

        const fileList = files.map((f) => `${f.status}: ${f.filename} (+${f.additions}, -${f.deletions})`).join("\n");
        const diffSummary = `PR #${pullNumber} in ${owner}/${repo} contains ${files.length} changed files:\n${fileList}`;

        // Determine change types
        const hasTests = files.some(f => f.filename.includes("test") || f.filename.includes("spec"));
        const hasDocs = files.some(f => f.filename.endsWith(".md") || f.filename.includes("docs/"));
        const hasFrontend = files.some(f => f.filename.match(/\.(tsx|jsx|css|scss|html)$/));
        const hasBackend = files.some(f => f.filename.match(/\.(ts|js|py|go|rs)$/) && !f.filename.match(/\.(tsx|jsx)$/));

        const analysis = {
            summary: diffSummary,
            tags: {
                tests: hasTests,
                docs: hasDocs,
                frontend: hasFrontend,
                backend: hasBackend,
            }
        };

        return {
            content: [
                {
                    type: "text",
                    text: JSON.stringify(analysis, null, 2),
                },
            ],
        };
    } catch (error: any) {
        throw new Error(`Failed to analyze PR: ${error.message}`);
    }
}

async function suggestTemplate(analysisStr: string, projectContext?: string) {
    const analysis = JSON.parse(analysisStr);
    let template = "Default PR Template";

    if (analysis.tags.frontend && analysis.tags.backend) {
        template = "Full Stack Feature Template";
    } else if (analysis.tags.frontend) {
        template = "UI/UX Improvement Template";
    } else if (analysis.tags.backend) {
        template = "Backend API/Logic Template";
    } else if (analysis.tags.docs && !analysis.tags.backend && !analysis.tags.frontend) {
        template = "Documentation Update Template";
    }

    if (analysis.tags.tests) {
        template += " (with Test Coverage Checklist)";
    }

    const suggestion = `Based on the changes, I suggest using the **${template}**.

**Analysis:**
${analysis.summary}

**Context applied:** ${projectContext || "None provided"}`;

    return {
        content: [
            {
                type: "text",
                text: suggestion,
            },
        ],
    };
}
