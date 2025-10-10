# Command Timeout Rule

**CRITICAL: Autonomous Command Management**

## Timeout Policy

### Terminal Commands
- **Max wait time**: 60 seconds for any command that appears idle/unresponsive
- **Action**: Kill the process and document the issue
- **Exception**: Builds/installs that show clear progress (downloading, compiling) can run longer

### MCP Functions
- **Max wait time**: 60 seconds
- **Action**: Cancel and move on, try alternative approach

### Simulator/Metro Bundler
- **Startup time**: Max 90 seconds
- **If hangs**: Kill process, try alternative (web build, or report blocker)

## Autonomous Decision Tree

```
Command Running → 60 seconds passed
    ↓
Is there visible progress? (downloading, %, logs)
    ↓ No
Kill process → Document issue → Try alternative OR report blocker
    ↓ Yes
Continue (check again in 30s)
```

## Examples

**✅ Good:**
- `npm install` downloading packages (showing progress) - let it run
- `expo start` bundling (showing %) - let it run
- Command stuck on same line for 60s → KILL IT

**❌ Bad:**
- Waiting 5 minutes for frozen command
- Assuming it's "almost done"
- Not using `timeout` or background process monitoring

