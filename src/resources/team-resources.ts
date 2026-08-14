import { Resource } from "@modelcontextprotocol/sdk/types.js";

export function registerResources(): Resource[] {
    return [
        {
            uri: "team://config/guidelines",
            name: "Team PR Guidelines",
            description: "Standard operating procedures for pull requests and code reviews.",
            mimeType: "text/markdown",
        },
        {
            uri: "team://config/escalation",
            name: "Escalation Policy",
            description: "Guidelines for when to escalate CI failures or deployment issues.",
            mimeType: "text/plain",
        },
    ];
}

export async function handleReadResource(uri: string) {
    switch (uri) {
        case "team://config/guidelines":
            return {
                contents: [
                    {
                        uri: "team://config/guidelines",
                        mimeType: "text/markdown",
                        text: "# Team PR Guidelines\n1. All PRs must have a description.\n2. CI must pass before merging.\n3. At least one approval required.\n4. Link related issues.",
                    },
                ],
            };
        case "team://config/escalation":
            return {
                contents: [
                    {
                        uri: "team://config/escalation",
                        mimeType: "text/plain",
                        text: "Escalate to the tech lead if CI fails 3 times consecutively on the same PR.",
                    },
                ],
            };
        default:
            throw new Error(`Resource not found: ${uri}`);
    }
}
