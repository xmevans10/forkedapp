# MCP Integration Guide

## Overview

This project now includes two powerful Model Context Protocol (MCP) servers that provide advanced capabilities for development and cloud management:

1. **GCP MCP Server** - Google Cloud Platform management and querying
2. **Peekaboo MCP Server** - macOS screenshot capture and visual analysis

## 🚀 GCP MCP Server

### Features
- 🔍 Query and modify GCP resources using natural language
- ☁️ Support for multiple GCP projects
- 🌐 Multi-region support
- 🔐 Secure credential handling (no credentials are exposed to external services)
- 🏃‍♂️ Local execution with your GCP credentials
- 🔄 Automatic retries for improved reliability

### Setup
1. **Install**: `npm install -g gcp-mcp`
2. **Configure GCP credentials**: `gcloud auth application-default login`
3. **Configure Cursor**: Already added to your Cursor settings

### Usage Examples
- "List all GCP projects I have access to"
- "Show me all Cloud SQL instances in project X"
- "What's my current billing status?"
- "Show me the logs from my Cloud Run services"
- "List all GKE clusters in us-central1"
- "Show me all Cloud Storage buckets in project X"
- "What Cloud Functions are deployed in us-central1?"

### Available Tools
- `run-gcp-code`: Execute GCP API calls using TypeScript code
- `list-projects`: List all accessible GCP projects
- `select-project`: Select a GCP project for subsequent operations
- `get-billing-info`: Get billing information for the current project
- `get-cost-forecast`: Get cost forecast for the current project
- `get-billing-budget`: Get billing budgets for the current project
- `list-gke-clusters`: List all GKE clusters in the current project
- `list-sql-instances`: List all Cloud SQL instances in the current project
- `get-logs`: Get Cloud Logging entries for the current project

## 👻 Peekaboo MCP Server

### Features
- 📸 Capture screenshots of applications or the entire system
- 🤖 Visual question answering through local or remote AI models
- 🎯 Window-specific captures
- 🔍 AI-powered image analysis
- 🏃‍♂️ Fast performance with ScreenCaptureKit
- 🔐 Secure local processing

### Setup
1. **Install**: `npm install -g @steipete/peekaboo-mcp`
2. **Grant permissions**:
   - Screen Recording permission (required)
   - Accessibility permission (optional, for window focus control)
3. **Configure Cursor**: Already added to your Cursor settings

### Usage Examples
- "Take a screenshot of my current screen"
- "Capture the Safari window"
- "Analyze this image and tell me what's shown"
- "Take a screenshot of the Finder and analyze it"
- "Capture the current app and describe what's happening"

### Available Tools
- `capture_screenshot`: Capture screenshots of applications or system
- `analyze_image`: Analyze captured images with AI
- `list_windows`: List available windows for capture
- `capture_window`: Capture specific windows by name or ID

## 🔧 Configuration

### Cursor Settings
The MCP servers are configured in your Cursor settings at:
`~/Library/Application Support/Cursor/User/settings.json`

```json
{
  "mcp.servers": {
    "gcp": {
      "command": "npx",
      "args": ["-y", "gcp-mcp"],
      "env": {}
    },
    "peekaboo": {
      "command": "npx",
      "args": ["-y", "@steipete/peekaboo-mcp"],
      "env": {}
    }
  }
}
```

### GCP Setup
1. Install Google Cloud CLI: `brew install google-cloud-sdk`
2. Authenticate: `gcloud auth application-default login`
3. Set default project: `gcloud config set project YOUR_PROJECT_ID`

### Peekaboo Setup
1. Grant Screen Recording permission in System Settings
2. Grant Accessibility permission (optional)
3. Test with: `peekaboo list server_status`

## 🎯 Use Cases for Your React Native Project

### GCP MCP for Your App
- **Monitor Supabase costs**: "What's my current Supabase billing status?"
- **Check deployment status**: "Show me all Cloud Run services"
- **Monitor logs**: "Show me recent logs from my Supabase functions"
- **Resource management**: "List all Cloud SQL instances"
- **Cost optimization**: "What's my cost forecast for this month?"

### Peekaboo MCP for Development
- **UI testing**: "Take a screenshot of my app and analyze the UI"
- **Debug assistance**: "Capture the current screen and help me debug this issue"
- **Documentation**: "Screenshot this feature and describe what it does"
- **Visual verification**: "Compare this screenshot with the design mockup"

## 🚨 Troubleshooting

### GCP MCP Issues
- **Authentication errors**: Run `gcloud auth application-default login`
- **Permission errors**: Check IAM roles for your account
- **API errors**: Verify that required APIs are enabled in your project

### Peekaboo MCP Issues
- **Permission denied**: Grant Screen Recording permission in System Settings
- **Window not found**: Try using fuzzy matching or list windows first
- **AI analysis failed**: Check API keys and provider configuration

### General MCP Issues
- **Command not found**: Ensure MCP servers are in your PATH
- **Connection issues**: Restart Cursor after configuration changes
- **Timeout errors**: Check network connectivity and server status

## 📚 Additional Resources

- [GCP MCP Documentation](https://github.com/eniayomi/gcp-mcp)
- [Peekaboo MCP Documentation](https://github.com/steipete/Peekaboo)
- [Model Context Protocol Specification](https://modelcontextprotocol.io/)

## 🔄 Updates

To update the MCP servers:

```bash
# Update GCP MCP
npm update -g gcp-mcp

# Update Peekaboo MCP
npm update -g @steipete/peekaboo-mcp
```

## 🎉 Benefits for Your Development Workflow

### Enhanced Productivity
- **Natural language queries** for complex cloud operations
- **Visual debugging** with screenshot analysis
- **Automated documentation** through visual capture
- **Cost monitoring** and optimization insights

### Better Development Experience
- **Integrated cloud management** directly in your IDE
- **Visual feedback** for UI development
- **Automated testing** with screenshot comparison
- **Real-time monitoring** of your deployed services

---

**Note**: Both MCP servers are now configured and ready to use in your Cursor environment. You can start using them immediately by asking natural language questions about your GCP resources or requesting screenshot captures and analysis.

