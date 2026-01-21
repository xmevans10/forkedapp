#!/bin/bash
# EAS Secrets Setup Script
# Run this script to configure required environment variables for production builds
#
# IMPORTANT: Before running, you need these values:
# 1. EXPO_PUBLIC_SUPABASE_URL - Your Supabase project URL
# 2. EXPO_PUBLIC_SUPABASE_ANON_KEY - Your Supabase anon/public key  
# 3. EXPO_PUBLIC_SENTRY_DSN - Your Sentry DSN for error tracking
# 4. SENTRY_AUTH_TOKEN - Your Sentry Auth Token for source map uploads

set -e

echo "=========================================="
echo "EAS Secrets Setup for Forked App"
echo "=========================================="
echo ""

# Check if eas-cli is available
if ! command -v eas &> /dev/null; then
    echo "Error: eas-cli is not installed. Run: npm install -g eas-cli"
    exit 1
fi

# Check if logged in
if ! eas whoami &> /dev/null; then
    echo "Error: Not logged in to EAS. Run: eas login"
    exit 1
fi

echo "Currently configured secrets:"
eas secret:list || echo "(No secrets found)"
echo ""

echo "=========================================="
echo "Required Environment Variables:"
echo "=========================================="
echo ""
echo "1. EXPO_PUBLIC_SUPABASE_URL"
echo "   Command: eas secret:create --scope project --name EXPO_PUBLIC_SUPABASE_URL --value 'https://your-project.supabase.co'"
echo ""
echo "2. EXPO_PUBLIC_SUPABASE_ANON_KEY" 
echo "   Command: eas secret:create --scope project --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value 'your-anon-key'"
echo ""
echo "3. EXPO_PUBLIC_SENTRY_DSN"
echo "   Command: eas secret:create --scope project --name EXPO_PUBLIC_SENTRY_DSN --value 'https://xxx@xxx.ingest.sentry.io/xxx'"
echo ""
echo "4. SENTRY_AUTH_TOKEN (Required for source maps)"
echo "   Command: eas secret:create --scope project --name SENTRY_AUTH_TOKEN --value 'your-sentry-auth-token'"
echo ""
echo "=========================================="
echo "Optional (for automated store submission):"
echo "=========================================="
echo ""
echo "iOS App Store:"
echo "  - APPLE_ID: Your Apple ID email"
echo "  - ASC_APP_ID: App Store Connect App ID"
echo "  - APPLE_TEAM_ID: Your Apple Developer Team ID"
echo ""
echo "Android Play Store:"
echo "  - GOOGLE_SERVICE_ACCOUNT_KEY: Path to service account JSON"
echo ""
echo "=========================================="
echo ""
echo "After setting secrets, verify with: eas secret:list"

