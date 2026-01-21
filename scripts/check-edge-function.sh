#!/usr/bin/env bash
set -euo pipefail

# Type check Supabase Edge Function using Deno
# Usage: ./scripts/check-edge-function.sh [--strict] <function-path>
#
# Options:
#   --strict    Exit with error code if Deno is not installed (for CI)
#
# Example:
#   ./scripts/check-edge-function.sh supabase/functions/ai-generate-image/index.ts

STRICT_MODE=false
FUNCTION_PATH=""

# Parse arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    --strict)
      STRICT_MODE=true
      shift
      ;;
    *)
      FUNCTION_PATH="$1"
      shift
      ;;
  esac
done

if [ -z "$FUNCTION_PATH" ]; then
  echo "Error: Function path is required" >&2
  echo "Usage: $0 [--strict] <function-path>" >&2
  echo "Example: $0 supabase/functions/ai-generate-image/index.ts" >&2
  exit 1
fi

if [ ! -f "$FUNCTION_PATH" ]; then
  echo "Error: Function file '$FUNCTION_PATH' not found" >&2
  exit 1
fi

# Check if deno is available
if ! command -v deno &> /dev/null; then
  if [ "$STRICT_MODE" = true ]; then
    echo "Error: Deno is not installed and --strict mode is enabled" >&2
    echo "Install Deno: curl -fsSL https://deno.land/install.sh | sh" >&2
    exit 1
  else
    echo "Warning: Deno is not installed. Skipping type check." >&2
    echo "" >&2
    echo "To install Deno:" >&2
    echo "  curl -fsSL https://deno.land/install.sh | sh" >&2
    echo "" >&2
    echo "Or use Homebrew (macOS):" >&2
    echo "  brew install deno" >&2
    echo "" >&2
    echo "To require Deno for CI/CD, use --strict flag:" >&2
    echo "  $0 --strict $FUNCTION_PATH" >&2
    exit 0
  fi
fi

# Run deno check
echo "Running deno check on $FUNCTION_PATH..."
deno check "$FUNCTION_PATH"



