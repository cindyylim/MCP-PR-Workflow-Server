import { Prompt } from "@modelcontextprotocol/sdk/types.js";
import { sanitizePromptArgument, validatePromptInput } from "../security/index.js";

export function registerPrompts(): Prompt[] {
    return [
        {
            name: "suggest-pr-template",
            description: "Generates a suggestion for which PR template to use based on file changes.",
            arguments: [
                { name: "analysis", description: "The PR analysis string.", required: true },
            ],
        },
        {
            name: "analyze-ci-failure",
            description: "Analyzes a CI failure and suggests next steps based on team policy.",
            arguments: [
                { name: "ci_summary", description: "The CI summary string.", required: true },
            ],
        },
    ];
}

export async function handleGetPrompt(name: string, args: Record<string, unknown> = {}) {
    switch (name) {
        case "suggest-pr-template": {
            const analysis = sanitizePromptArgument(
                validatePromptInput(args.analysis, "analysis"),
                "analysis"
            );
            return {
                description: "PR Template Suggestion Prompt",
                messages: [
                    {
                        role: "user",
                        content: {
                            type: "text",
                            text: `I have analyzed the following file changes in a PR:
---
${analysis}
---

Which PR template should I use? Suggest one and provide a reason based on team guidelines.`,
                        },
                    },
                ],
            };
        }
        case "analyze-ci-failure": {
            const ciSummary = sanitizePromptArgument(
                validatePromptInput(args.ci_summary, "ci_summary"),
                "ci_summary"
            );
            return {
                description: "CI Failure Analysis Prompt",
                messages: [
                    {
                        role: "user",
                        content: {
                            type: "text",
                            text: `The CI pipeline has failed with the following results:
---
${ciSummary}
---

Based on the team escalation policy, what are the next steps?`,
                        },
                    },
                ],
            };
        }
        default:
            throw new Error(`Prompt not found: ${name}`);
    }
}
