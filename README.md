# MCP PR Workflow Server

<<<<<<< HEAD
<img width="780" height="325" alt="MCP-Server-1" src="https://github.com/user-attachments/assets/c2f67840-bc8e-4259-81ac-0f7f8d71a563" />
<img width="734" height="543" alt="MCP-Server-2" src="https://github.com/user-attachments/assets/8889992b-e8d0-46ce-a2c0-8e1f1bc6039d" />
<img width="760" height="667" alt="MCP-Server-3" src="https://github.com/user-attachments/assets/5bc9d063-3c64-44db-91c9-86e60974c3b1" />
<img width="775" height="672" alt="MCP-Server-4" src="https://github.com/user-attachments/assets/522167af-d625-459c-9b59-e85437d664c9" />
<img width="733" height="541" alt="MCP-Server-5" src="https://github.com/user-attachments/assets/e7b5e9fd-7d79-47b3-b544-457480256d11" />
<img width="746" height="240" alt="MCP-Server-6" src="https://github.com/user-attachments/assets/86d10c49-4e4b-4306-ae58-76ce6f74b7ac" />
<img width="781" height="278" alt="MCP-Server-7" src="https://github.com/user-attachments/assets/7fe08e44-ead4-40ad-b917-90973908cb91" />
<img width="778" height="679" alt="MCP-Server-8" src="https://github.com/user-attachments/assets/957e7b0a-1494-4377-8028-290b7518b8db" />

This MCP server provides tools and resources to streamline GitHub PR workflows, monitor CI/CD, and notify teams via Slack.
=======
**Production-style MCP server that connects AI assistants to GitHub PRs, CI, and Slack — with guardrails.**
>>>>>>> 5d722be (Update README.md to enhance project description, clarify architecture, and outline security model and features for the MCP PR Workflow Server.)

Built in TypeScript for teams that want automated PR triage and deployment notifications without giving an LLM unbounded access to repos or chat.

---

## At a glance

| | |
|---|---|
| **Problem** | PR review, CI follow-up, and Slack alerts are repetitive; AI can help, but only if integrations are scoped and safe. |
| **Solution** | An MCP server that exposes PR/CI/Slack actions as typed tools, with validation, allowlists, and secret redaction on every outbound path. |
| **Stack** | TypeScript · MCP SDK · Octokit · Slack Web API · Zod |
| **Quality** | 84 unit tests across 11 files · Vitest · typed tool dispatch |
| **Run locally** | `npm install && npm test && npm run build && npm start` |

---

## What this demonstrates

- **Integration design** — Third-party APIs (GitHub, Slack) wrapped as a small, testable tool surface for LLM clients.
- **Security-by-default** — Repo allowlists, channel allowlists, input validation, prompt-injection checks, and secret redaction before anything leaves the process.
- **Reliable server behavior** — Unknown tools and validation failures return MCP errors (`isError: true`) instead of crashing the server.
- **Separation of concerns** — Tool registration, request dispatch, security, and resources live in focused modules with dedicated tests.
- **MCP fluency** — Tools, resources, and prompts implemented against the Model Context Protocol spec.

---

## Architecture

```mermaid
flowchart LR
  Client[AI Client / Claude Desktop] -->|stdio MCP| Server[MCP Server]
  Server --> Dispatch[runtime.dispatchToolCall]
  Dispatch --> PR[PR Tools]
  Dispatch --> CI[CI Tools]
  Dispatch --> Slack[Slack Tools]
  Dispatch --> Issues[Issue Tools]
  PR --> GitHub[GitHub API]
  CI --> GitHub
  Issues --> GitHub
  Slack --> SlackAPI[Slack Web API]
  Dispatch --> Security[validation · allowlist · sanitize]
  Security --> Dispatch
```

**Request flow:** Client calls a tool → input is validated → repo/channel allowlists are enforced → external API runs → response is sanitized → result returned (or structured error).

---

## Security model

Designed for least privilege when an LLM can trigger side effects:

| Control | Behavior |
|---------|----------|
| **Repository allowlist** | GitHub tools only run against repos in `ALLOWED_REPOS`. |
| **Slack channel allowlist** | Posts are limited to `SLACK_CHANNEL_ID`; mismatched `channel_id` args are rejected. |
| **Input validation** | Owner, repo, PR numbers, titles, and message lengths validated before use. |
| **Prompt injection defense** | User-supplied PR text, issue bodies, Slack messages, and prompt args scanned for instruction-override patterns. |
| **Secret redaction** | Tokens and sensitive patterns stripped from PR comments, Slack messages, and tool responses. |
| **No credential leakage** | Env vars and channel IDs are never returned via tools or resources. |

Startup fails fast if required configuration is missing or invalid.

---

## Tools & resources

| Tool | Purpose |
|------|---------|
| `analyze_file_changes` | Classify PR diff (features, fixes, docs, etc.) |
| `suggest_template` | Recommend a PR template from analysis |
| `analyze_ci_results` | Summarize GitHub Actions run status |
| `update_pr_status` | Post a sanitized comment on a PR |
| `send_slack_notification` | Send a validated Slack message |
| `notify_deployment_status` | Deployment success/failure alert |
| `create_follow_up_issue` | Open a GitHub issue from PR context |

| Resource | Purpose |
|----------|---------|
| `team://config/guidelines` | Team PR guidelines |
| `team://config/escalation` | CI failure escalation policy |

---

## Quick start

```bash
git clone <repo-url>
cd MCP-PR-Workflow-Server
npm install
cp .env.example .env   # fill in tokens and allowlists
npm test                 # 84 tests
npm run build
npm start
```

### Environment

```bash
GITHUB_TOKEN=ghp_...
SLACK_BOT_TOKEN=xoxb-...
SLACK_CHANNEL_ID=C12345678
ALLOWED_REPOS=your-org/your-repo,another-org/another-repo
```

### Claude Desktop

```json
{
  "mcpServers": {
    "pr-workflow": {
      "command": "node",
      "args": ["/absolute/path/to/MCP-PR-Workflow-Server/dist/index.js"],
      "env": {
        "GITHUB_TOKEN": "your_github_token",
        "SLACK_BOT_TOKEN": "xoxb-your-token",
        "SLACK_CHANNEL_ID": "C12345678",
        "ALLOWED_REPOS": "your-org/your-repo"
      }
    }
  }
}
```

---

## Project layout

```
src/
├── index.ts              # MCP server + handler registration
├── runtime.ts            # Startup checks + tool dispatch
├── tools/                # GitHub, CI, Slack, issue tools
├── resources/            # Team config resources
├── prompts/              # Workflow prompts
└── security/             # Validation, allowlists, sanitization
```
