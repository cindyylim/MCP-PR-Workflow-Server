import { describe, expect, it } from "vitest";
import { handleReadResource, registerResources } from "./team-resources.js";

describe("team resources", () => {
    it("lists only non-sensitive resources", () => {
        expect(registerResources().map((resource) => resource.uri)).toEqual([
            "team://config/guidelines",
            "team://config/escalation",
        ]);
    });

    it("returns guideline and escalation text", async () => {
        const guidelines = await handleReadResource("team://config/guidelines");
        expect(guidelines.contents[0].text).toContain("CI must pass");

        const escalation = await handleReadResource("team://config/escalation");
        expect(escalation.contents[0].text).toContain("Escalate");
    });

    it("rejects unknown resource URIs", async () => {
        await expect(handleReadResource("team://config/missing")).rejects.toThrow(
            /Resource not found: team:\/\/config\/missing/
        );
    });
});
