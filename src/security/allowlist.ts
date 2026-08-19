import "dotenv/config";

function parseAllowedRepos(): Set<string> {
    const raw = process.env.ALLOWED_REPOS?.trim();
    if (!raw) {
        throw new Error(
            "ALLOWED_REPOS is not configured. Set it to a comma-separated list of owner/repo pairs."
        );
    }

    const repos = raw
        .split(",")
        .map((entry) => entry.trim().toLowerCase())
        .filter(Boolean);

    if (repos.length === 0) {
        throw new Error("ALLOWED_REPOS must include at least one owner/repo pair.");
    }

    for (const repo of repos) {
        if (!/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?\/(?!\.\.?$)[a-z0-9._-]{1,100}$/i.test(repo)) {
            throw new Error(
                `Invalid ALLOWED_REPOS entry "${repo}". Expected format: owner/repo.`
            );
        }
    }

    return new Set(repos);
}

export function resolveSlackChannel(requested?: string): string {
    const allowed = process.env.SLACK_CHANNEL_ID?.trim();
    if (!allowed) {
        throw new Error("Slack Channel ID is required (env SLACK_CHANNEL_ID).");
    }

    if (!requested) {
        return allowed;
    }

    if (requested.toLowerCase() !== allowed.toLowerCase()) {
        throw new Error("Slack channel is not allowed. Access denied.");
    }

    return allowed;
}

export function getAllowedRepos(): Set<string> {
    return parseAllowedRepos();
}

export function assertRepoAllowed(owner: string, repo: string): void {
    const key = `${owner}/${repo}`.toLowerCase();
    if (!getAllowedRepos().has(key)) {
        throw new Error(
            `Repository ${owner}/${repo} is not in ALLOWED_REPOS. Access denied.`
        );
    }
}
