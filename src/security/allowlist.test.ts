import { afterEach, describe, expect, it } from "vitest";
import { assertRepoAllowed, getAllowedRepos, resolveSlackChannel } from "./allowlist.js";

const originalAllowedRepos = process.env.ALLOWED_REPOS;
const originalSlackChannel = process.env.SLACK_CHANNEL_ID;

afterEach(() => {
    process.env.ALLOWED_REPOS = originalAllowedRepos;
    process.env.SLACK_CHANNEL_ID = originalSlackChannel;
});

describe("getAllowedRepos", () => {
    it("parses and lowercases configured repos", () => {
        process.env.ALLOWED_REPOS = "Acme/Web-App, acme/.github";
        expect(getAllowedRepos()).toEqual(new Set(["acme/web-app", "acme/.github"]));
    });

    it("rejects missing or empty configuration", () => {
        delete process.env.ALLOWED_REPOS;
        expect(() => getAllowedRepos()).toThrow(/ALLOWED_REPOS is not configured/);

        process.env.ALLOWED_REPOS = " , ";
        expect(() => getAllowedRepos()).toThrow(/at least one/);
    });

    it("rejects malformed entries", () => {
        process.env.ALLOWED_REPOS = "not-a-repo";
        expect(() => getAllowedRepos()).toThrow(/Invalid ALLOWED_REPOS entry/);
    });
});

describe("assertRepoAllowed", () => {
    it("allows listed repos case-insensitively", () => {
        process.env.ALLOWED_REPOS = "acme/web-app,acme/.github";
        expect(() => assertRepoAllowed("Acme", "Web-App")).not.toThrow();
        expect(() => assertRepoAllowed("acme", ".github")).not.toThrow();
    });

    it("denies unlisted repos", () => {
        process.env.ALLOWED_REPOS = "acme/web-app";
        expect(() => assertRepoAllowed("acme", "secrets")).toThrow(/Access denied/);
    });
});

describe("resolveSlackChannel", () => {
    it("defaults to SLACK_CHANNEL_ID", () => {
        process.env.SLACK_CHANNEL_ID = "C12345678";
        expect(resolveSlackChannel()).toBe("C12345678");
        expect(resolveSlackChannel(undefined)).toBe("C12345678");
    });

    it("allows a matching requested channel", () => {
        process.env.SLACK_CHANNEL_ID = "C12345678";
        expect(resolveSlackChannel("c12345678")).toBe("C12345678");
    });

    it("rejects a different channel", () => {
        process.env.SLACK_CHANNEL_ID = "C12345678";
        expect(() => resolveSlackChannel("D99999999")).toThrow(/not allowed/);
    });

    it("requires SLACK_CHANNEL_ID", () => {
        delete process.env.SLACK_CHANNEL_ID;
        expect(() => resolveSlackChannel()).toThrow(/Slack Channel ID is required/);
    });
});
