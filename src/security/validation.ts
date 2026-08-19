const GITHUB_OWNER_PATTERN = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
const GITHUB_REPO_PATTERN = /^(?!\.\.?$)[a-zA-Z0-9._-]{1,100}$/;
const MAX_PULL_NUMBER = 1_000_000;
const MAX_COMMENT_LENGTH = 65_536;
const MAX_ISSUE_TITLE_LENGTH = 256;
const MAX_ISSUE_BODY_LENGTH = 65_536;
export const MAX_SLACK_MESSAGE_LENGTH = 4_000;
const MAX_PROJECT_NAME_LENGTH = 128;
const MAX_PROMPT_INPUT_LENGTH = 100_000;

export interface RepoRef {
    owner: string;
    repo: string;
}

export function validateOwner(owner: unknown): string {
    if (typeof owner !== "string" || !owner.trim()) {
        throw new Error("owner must be a non-empty string.");
    }

    const normalized = owner.trim();
    if (!GITHUB_OWNER_PATTERN.test(normalized)) {
        throw new Error("owner contains invalid characters.");
    }

    return normalized;
}

export function validateRepo(repo: unknown): string {
    if (typeof repo !== "string" || !repo.trim()) {
        throw new Error("repo must be a non-empty string.");
    }

    const normalized = repo.trim();
    if (!GITHUB_REPO_PATTERN.test(normalized)) {
        throw new Error("repo contains invalid characters.");
    }

    return normalized;
}

export function validateRepoRef(owner: unknown, repo: unknown): RepoRef {
    return {
        owner: validateOwner(owner),
        repo: validateRepo(repo),
    };
}

export function validatePullNumber(pullNumber: unknown): number {
    let value = pullNumber;

    if (typeof value === "string" && /^\d+$/.test(value.trim())) {
        value = Number(value.trim());
    }

    if (typeof value !== "number" || !Number.isInteger(value)) {
        throw new Error("pull_number must be an integer.");
    }

    if (value < 1 || value > MAX_PULL_NUMBER) {
        throw new Error("pull_number is out of allowed range.");
    }

    return value;
}

export function validateRequiredString(
    value: unknown,
    fieldName: string,
    maxLength: number
): string {
    if (typeof value !== "string" || !value.trim()) {
        throw new Error(`${fieldName} must be a non-empty string.`);
    }

    const normalized = value.trim();
    if (normalized.length > maxLength) {
        throw new Error(`${fieldName} exceeds the maximum length of ${maxLength} characters.`);
    }

    return normalized;
}

export function validateOptionalString(
    value: unknown,
    fieldName: string,
    maxLength: number
): string | undefined {
    if (value === undefined || value === null || value === "") {
        return undefined;
    }

    return validateRequiredString(value, fieldName, maxLength);
}

export function validatePrCommentMessage(message: unknown): string {
    return validateRequiredString(message, "message", MAX_COMMENT_LENGTH);
}

export function validateIssueTitle(title: unknown): string {
    return validateRequiredString(title, "title", MAX_ISSUE_TITLE_LENGTH);
}

export function validateIssueBody(body: unknown): string | undefined {
    return validateOptionalString(body, "body", MAX_ISSUE_BODY_LENGTH);
}

export function validateSlackMessage(message: unknown): string {
    return validateRequiredString(message, "message", MAX_SLACK_MESSAGE_LENGTH);
}

export function validateProjectName(project: unknown): string {
    return validateRequiredString(project, "project", MAX_PROJECT_NAME_LENGTH);
}

export function validateDeploymentStatus(status: unknown): "success" | "failure" {
    if (status !== "success" && status !== "failure") {
        throw new Error('status must be either "success" or "failure".');
    }

    return status;
}

export function validatePromptInput(value: unknown, fieldName: string): string {
    return validateRequiredString(value, fieldName, MAX_PROMPT_INPUT_LENGTH);
}

export function validateSlackChannelId(channelId: unknown): string | undefined {
    if (channelId === undefined || channelId === null || channelId === "") {
        return undefined;
    }

    if (typeof channelId !== "string") {
        throw new Error("channel_id must be a string.");
    }

    const normalized = channelId.trim();
    if (!/^[A-Z0-9]+$/i.test(normalized)) {
        throw new Error("channel_id contains invalid characters.");
    }

    return normalized;
}
