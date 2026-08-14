import "dotenv/config";

let cachedAllowedRepos: Set<string> | null = null;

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
        if (!/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(repo)) {
            throw new Error(
                `Invalid ALLOWED_REPOS entry "${repo}". Expected format: owner/repo.`
            );
        }
    }

    return new Set(repos);
}

export function getAllowedRepos(): Set<string> {
    if (!cachedAllowedRepos) {
        cachedAllowedRepos = parseAllowedRepos();
    }
    return cachedAllowedRepos;
}

export function assertRepoAllowed(owner: string, repo: string): void {
    const key = `${owner}/${repo}`.toLowerCase();
    if (!getAllowedRepos().has(key)) {
        throw new Error(
            `Repository ${owner}/${repo} is not in ALLOWED_REPOS. Access denied.`
        );
    }
}
