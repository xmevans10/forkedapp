#!/bin/bash

# Deploy the bot-recipe-poster function with public access (no JWT verification)
# This allows GitHub Actions to call the function without authentication

echo "Deploying bot-recipe-poster function with public access..."

# Deploy the function without JWT verification
supabase functions deploy bot-recipe-poster --no-verify-jwt

if [ $? -eq 0 ]; then
    echo "✅ Function deployed successfully with public access"
    echo "The function can now be called without authentication headers"
else
    echo "❌ Function deployment failed"
    exit 1
fi
