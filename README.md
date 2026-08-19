# MCP PR Workflow Server

This MCP server provides tools and resources to streamline GitHub PR workflows, monitor CI/CD, and notify teams via Slack.

## Features

- **PR Analysis**: Automatically analyze file changes and suggest templates.
- **CI Monitoring**: Summarize GitHub Actions runs and update PR status.
- **Slack Notifications**: Send deployment status and custom alerts.
- **Follow-up Tasks**: Create GitHub issues directly from the PR context.

## Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Create a `.env` file based on `.env.example`:
   ```bash
   GITHUB_TOKEN=your_github_token
   SLACK_BOT_TOKEN=xoxb-your-token
   SLACK_CHANNEL_ID=C12345678
   ALLOWED_REPOS=your-org/your-repo,another-org/another-repo
   ```

3. **Build the project**:
   ```bash
   npm run build
   ```

4. **Run tests**:
   ```bash
   npm test
   ```

5. **Run the server**:
   ```bash
   npm start
   ```

## Usage in Claude Desktop

Add the following to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "pr-workflow": {
      "command": "node",
      "args": ["/path/to/mcp-pr-workflow-server/dist/index.js"],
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

## Tools

- `analyze_file_changes`: Analyze PR diffs.
- `suggest_template`: Suggest PR templates.
- `analyze_ci_results`: Formats CI status.
- `update_pr_status`: Adds comments to PRs.
- `send_slack_notification`: Generic Slack alerts.
- `notify_deployment_status`: Success/failure alerts.
- `create_follow_up_issue`: Create GitHub issues.

Unknown tool names and validation failures are returned as MCP tool errors (`isError: true`) rather than crashing the server.

## Resources

- `team://config/guidelines`: PR guidelines.
- `team://config/escalation`: CI failure policy.

## Security

- **Repository allowlist**: GitHub tools only operate on repositories listed in `ALLOWED_REPOS`.
- **Slack channel allowlist**: Slack tools only post to `SLACK_CHANNEL_ID`. A `channel_id` argument is rejected unless it matches that value.
- **Input validation**: Owner, repo, PR numbers, titles, and message lengths are validated before use.
- **Prompt injection protection**: User-supplied PR comments, issue text, Slack messages, and prompt arguments are scanned for instruction-override patterns.
- **Secret redaction**: Tokens, keys, and other sensitive patterns are redacted from outbound PR comments, Slack messages, and tool responses.
- **No credential exposure**: Environment variables and channel IDs are never returned through tools or resources.
