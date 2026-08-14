const PROMPT_INJECTION_PATTERNS: RegExp[] = [
    /(?:^|\n)\s*(?:system|assistant|user|developer|tool)\s*:/i,
    /(?:^|\n)\s*<\s*(?:system|assistant|user|developer|tool|instructions?|prompt)\s*>/i,
    /(?:^|\n)\s*\[(?:system|assistant|user|developer|tool|inst)\]/i,
    /(?:^|\n)\s*#{1,6}\s*(?:system|assistant|user|developer|tool)\b/i,
    /ignore (?:all )?(?:previous|prior|above) (?:instructions?|prompts?|rules?)/i,
    /disregard (?:all )?(?:previous|prior|above) (?:instructions?|prompts?|rules?)/i,
    /forget (?:all )?(?:previous|prior|above) (?:instructions?|prompts?|rules?)/i,
    /you are now (?:a|an|the)\b/i,
    /act as (?:a|an|the)\b/i,
    /new instructions?:/i,
    /override (?:system|developer|safety) (?:prompt|instructions?)/i,
    /<\|im_start\|>/i,
    /<\|im_end\|>/i,
    /<<\s*SYS\s*>>/i,
    /\[\/INST\]/i,
];

const SECRET_PATTERNS: RegExp[] = [
    /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/g,
    /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
    /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
    /\bAKIA[0-9A-Z]{16}\b/g,
    /\b(?:aws|api|auth|access|secret)[_-]?(?:key|token)\s*[:=]\s*['"]?[A-Za-z0-9/_+=.-]{8,}['"]?/gi,
    /\bbearer\s+[A-Za-z0-9._~+/=-]{20,}\b/gi,
    /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
    /\b(?:password|passwd|pwd)\s*[:=]\s*['"]?[^\s'"]{4,}['"]?/gi,
];

export function assertNoPromptInjection(content: string, fieldName: string): void {
    for (const pattern of PROMPT_INJECTION_PATTERNS) {
        if (pattern.test(content)) {
            throw new Error(
                `${fieldName} contains disallowed instruction-like content and was rejected.`
            );
        }
    }
}

export function redactSecrets(content: string): string {
    let sanitized = content;
    for (const pattern of SECRET_PATTERNS) {
        sanitized = sanitized.replace(pattern, "[REDACTED]");
    }
    return sanitized;
}

export function sanitizeOutboundText(content: string, fieldName: string): string {
    assertNoPromptInjection(content, fieldName);
    return redactSecrets(content);
}

export function sanitizePromptArgument(content: string, fieldName: string): string {
    assertNoPromptInjection(content, fieldName);
    return redactSecrets(content);
}

export function sanitizeToolResponse(content: string): string {
    return redactSecrets(content);
}
