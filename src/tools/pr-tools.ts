import { Octokit } from "@octokit/rest";
import { Tool } from "@modelcontextprotocol/sdk/types.js";
import "dotenv/config";
import {
    assertRepoAllowed,
    sanitizePromptArgument,
    sanitizeToolResponse,
    validatePromptInput,
    validatePullNumber,
    validateRepoRef,
} from "../security/index.js";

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
    const toolArgs = args ?? {};
    switch (name) {
        case "analyze_file_changes":
            return await analyzeFileChanges(toolArgs.owner, toolArgs.repo, toolArgs.pull_number);
        case "suggest_template":
            return await suggestTemplate(toolArgs.analysis, toolArgs.project_context);
        default:
            return null;
    }
}

async function analyzeFileChanges(owner: string, repo: string, pullNumber: number) {
    const repoRef = validateRepoRef(owner, repo);
    const validatedPullNumber = validatePullNumber(pullNumber);
    assertRepoAllowed(repoRef.owner, repoRef.repo);

    try {
        const files = await octokit.paginate(octokit.pulls.listFiles, {
            owner: repoRef.owner,
            repo: repoRef.repo,
            pull_number: validatedPullNumber,
            per_page: 100,
        });

        const normalizedFiles = files.map(f => ({
            ...f,
            normalized: f.filename.toLowerCase(),
        }));

        const fileList = normalizedFiles
            .map(f => `${f.status}: ${f.filename} (+${f.additions}, -${f.deletions})`)
            .join("\n");

        const diffSummary = `PR #${validatedPullNumber} in ${repoRef.owner}/${repoRef.repo} contains ${normalizedFiles.length} changed files:\n${fileList}`;

        const isTest = (name: string) =>
            name.includes("test") || name.includes("spec");

        const isDoc = (name: string) =>
            name.endsWith(".md") ||
            name.endsWith(".rst") ||
            name.includes("docs/");

        const isFrontend = (name: string) =>
            /\.(tsx|jsx|css|scss|html)$/i.test(name);

        const isBackend = (name: string) =>
            /\.(ts|js|py|go|rs)$/i.test(name) &&
            !/\.(tsx|jsx)$/i.test(name);

        const hasTests = normalizedFiles.some(f => isTest(f.normalized));
        const hasDocs = normalizedFiles.some(f => isDoc(f.normalized));
        const hasFrontend = normalizedFiles.some(f => isFrontend(f.normalized));
        const hasBackend = normalizedFiles.some(f => isBackend(f.normalized));

        const analysis = {
            summary: diffSummary,
            tags: {
                tests: hasTests,
                docs: hasDocs,
                frontend: hasFrontend,
                backend: hasBackend,
            },
        };

        return {
            content: [
                {
                    type: "text",
                    text: sanitizeToolResponse(JSON.stringify(analysis, null, 2)),
                },
            ],
        };
    } catch (error: any) {
        throw new Error(`Failed to analyze PR: ${error.message}`);
    }
}

async function suggestTemplate(analysisStr: string, projectContext?: string) {
    const analysis = validatePromptInput(analysisStr, "analysis");
    const safeAnalysis = sanitizePromptArgument(analysis, "analysis");
    const safeContext = projectContext
        ? sanitizePromptArgument(
            validatePromptInput(projectContext, "project_context"),
            "project_context"
        )
        : undefined;

    const parsedAnalysis = parseFileChangeAnalysis(safeAnalysis);

    let template = "Default PR Template";

    if (parsedAnalysis.tags.frontend && parsedAnalysis.tags.backend) {
        template = "Full Stack Feature Template";
    } else if (parsedAnalysis.tags.frontend) {
        template = "UI/UX Improvement Template";
    } else if (parsedAnalysis.tags.backend) {
        template = "Backend API/Logic Template";
    } else if (parsedAnalysis.tags.docs && !parsedAnalysis.tags.backend && !parsedAnalysis.tags.frontend) {
        template = "Documentation Update Template";
    }

    if (parsedAnalysis.tags.tests) {
        template += " (with Test Coverage Checklist)";
    }

    const suggestion = sanitizeToolResponse(`Based on the changes, I suggest using the **${template}**.

**Analysis:**
${parsedAnalysis.summary}

**Context applied:** ${safeContext || "None provided"}`);

    return {
        content: [
            {
                type: "text",
                text: suggestion,
            },
        ],
    };
}

function parseFileChangeAnalysis(raw: string): {
    summary: string;
    tags: {
        frontend: boolean;
        backend: boolean;
        docs: boolean;
        tests: boolean;
    };
} {
    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        throw new Error("analysis must be valid JSON from analyze_file_changes.");
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("analysis must be a JSON object from analyze_file_changes.");
    }

    const record = parsed as Record<string, unknown>;
    const tags = record.tags;
    if (!tags || typeof tags !== "object" || Array.isArray(tags)) {
        throw new Error("analysis.tags must be an object from analyze_file_changes.");
    }

    const tagRecord = tags as Record<string, unknown>;
    return {
        summary: typeof record.summary === "string" ? record.summary : "",
        tags: {
            frontend: Boolean(tagRecord.frontend),
            backend: Boolean(tagRecord.backend),
            docs: Boolean(tagRecord.docs),
            tests: Boolean(tagRecord.tests),
        },
    };
}
