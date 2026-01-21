#!/bin/bash
# Setup EAS Environment Variables for Production
# Run this script to configure your production environment variables

echo "🔧 Setting up EAS Environment Variables for Forked App"
echo ""
echo "This script will guide you through setting up the required environment variables."
echo "You'll need your Supabase credentials ready."
echo ""

# Check if eas-cli is installed
if ! command -v eas &> /dev/null; then
    echo "❌ EAS CLI is not installed. Install it with: npm install -g eas-cli"
    exit 1
fi

# Check if logged in
if ! eas whoami &> /dev/null; then
    echo "❌ Not logged in to EAS. Run: eas login"
    exit 1
fi

echo "✅ EAS CLI is ready"
echo ""
echo "📋 Required Environment Variables:"
echo "  - EXPO_PUBLIC_SUPABASE_URL (required)"
echo "  - EXPO_PUBLIC_SUPABASE_ANON_KEY (required)"
echo "  - EXPO_PUBLIC_SENTRY_DSN (recommended for error tracking)"
echo ""

read -p "Do you want to set up production environment variables now? (y/n) " -n 1 -r
echo ""

if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Exiting. Run this script again when ready."
    exit 0
fi

echo ""
echo "📝 Setting up PRODUCTION environment variables..."
echo ""

# Supabase URL
read -p "Enter your Supabase URL (e.g., https://xxx.supabase.co): " SUPABASE_URL
if [ -n "$SUPABASE_URL" ]; then
    eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value "$SUPABASE_URL" --visibility plaintext
    echo "✅ EXPO_PUBLIC_SUPABASE_URL set"
fi

# Supabase Anon Key
read -p "Enter your Supabase Anon Key: " SUPABASE_ANON_KEY
if [ -n "$SUPABASE_ANON_KEY" ]; then
    eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "$SUPABASE_ANON_KEY" --visibility secret
    echo "✅ EXPO_PUBLIC_SUPABASE_ANON_KEY set"
fi

# Sentry DSN (optional)
read -p "Enter your Sentry DSN (or press Enter to skip): " SENTRY_DSN
if [ -n "$SENTRY_DSN" ]; then
    eas env:create --environment production --name EXPO_PUBLIC_SENTRY_DSN --value "$SENTRY_DSN" --visibility plaintext
    echo "✅ EXPO_PUBLIC_SENTRY_DSN set"
fi

echo ""
echo "🎉 Environment setup complete!"
echo ""
echo "To verify, run: eas env:list --environment production"
echo ""


