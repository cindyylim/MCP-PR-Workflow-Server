import { describe, expect, it } from "vitest";
import {
    MAX_SLACK_MESSAGE_LENGTH,
    validateDeploymentStatus,
    validateIssueBody,
    validateIssueTitle,
    validateOptionalString,
    validateOwner,
    validatePrCommentMessage,
    validateProjectName,
    validatePromptInput,
    validatePullNumber,
    validateRepo,
    validateRepoRef,
    validateSlackChannelId,
    validateSlackMessage,
} from "./validation.js";

describe("validateOwner", () => {
    it("accepts GitHub-style owner names", () => {
        expect(validateOwner("acme")).toBe("acme");
        expect(validateOwner("Acme-Org")).toBe("Acme-Org");
        expect(validateOwner(" a ")).toBe("a");
    });

    it("rejects invalid owners", () => {
        expect(() => validateOwner("")).toThrow(/non-empty/);
        expect(() => validateOwner(".github")).toThrow(/invalid characters/);
        expect(() => validateOwner("acme/org")).toThrow(/invalid characters/);
        expect(() => validateOwner("-acme")).toThrow(/invalid characters/);
        expect(() => validateOwner("acme-")).toThrow(/invalid characters/);
    });
});

describe("validateRepo", () => {
    it("accepts common repo names including .github", () => {
        expect(validateRepo("web-app")).toBe("web-app");
        expect(validateRepo(".github")).toBe(".github");
        expect(validateRepo("foo.js")).toBe("foo.js");
    });

    it("rejects path-like or empty names", () => {
        expect(() => validateRepo(".")).toThrow(/invalid characters/);
        expect(() => validateRepo("..")).toThrow(/invalid characters/);
        expect(() => validateRepo("acme/web-app")).toThrow(/invalid characters/);
        expect(() => validateRepo("")).toThrow(/non-empty/);
    });
});

describe("validateRepoRef", () => {
    it("returns trimmed owner and repo", () => {
        expect(validateRepoRef(" acme ", " web-app ")).toEqual({
            owner: "acme",
            repo: "web-app",
        });
    });
});

describe("validatePullNumber", () => {
    it("accepts integers and numeric strings", () => {
        expect(validatePullNumber(42)).toBe(42);
        expect(validatePullNumber("42")).toBe(42);
        expect(validatePullNumber(" 7 ")).toBe(7);
    });

    it("rejects non-integers and out-of-range values", () => {
        expect(() => validatePullNumber(1.5)).toThrow(/integer/);
        expect(() => validatePullNumber("42.0")).toThrow(/integer/);
        expect(() => validatePullNumber("abc")).toThrow(/integer/);
        expect(() => validatePullNumber(0)).toThrow(/range/);
        expect(() => validatePullNumber(1_000_001)).toThrow(/range/);
    });
});

describe("string validators", () => {
    it("trims and enforces length", () => {
        expect(validatePrCommentMessage("  hello  ")).toBe("hello");
        expect(validateIssueTitle("bug")).toBe("bug");
        expect(validateIssueBody(undefined)).toBeUndefined();
        expect(validateIssueBody("notes")).toBe("notes");
        expect(validateOptionalString(null, "details", 10)).toBeUndefined();
        expect(validateOptionalString("", "details", 10)).toBeUndefined();
        expect(() => validateIssueTitle("x".repeat(257))).toThrow(/maximum length/);
        expect(() => validateSlackMessage("")).toThrow(/non-empty/);
        expect(() => validateSlackMessage("x".repeat(MAX_SLACK_MESSAGE_LENGTH + 1))).toThrow(/maximum length/);
        expect(validateProjectName("api")).toBe("api");
        expect(validatePromptInput("analysis", "analysis")).toBe("analysis");
        expect(validatePromptInput("x".repeat(50_000), "analysis").length).toBe(50_000);
    });
});

describe("validateDeploymentStatus", () => {
    it("allows only success or failure", () => {
        expect(validateDeploymentStatus("success")).toBe("success");
        expect(validateDeploymentStatus("failure")).toBe("failure");
        expect(() => validateDeploymentStatus("pending")).toThrow(/success/);
    });
});

describe("validateSlackChannelId", () => {
    it("treats missing values as unset", () => {
        expect(validateSlackChannelId(undefined)).toBeUndefined();
        expect(validateSlackChannelId(null)).toBeUndefined();
        expect(validateSlackChannelId("")).toBeUndefined();
    });

    it("accepts Slack-style IDs", () => {
        expect(validateSlackChannelId("C12345678")).toBe("C12345678");
        expect(validateSlackChannelId(" c123 ")).toBe("c123");
    });

    it("rejects channel names and other formats", () => {
        expect(() => validateSlackChannelId("#general")).toThrow(/invalid characters/);
        expect(() => validateSlackChannelId(123)).toThrow(/must be a string/);
    });
});
