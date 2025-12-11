#!/bin/bash
# Verification script for Resilient AI Generation deployment prerequisites

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo "🔍 Verifying Deployment Prerequisites"
echo "======================================"
echo ""

ERRORS=0

# Check Supabase CLI
if command -v supabase &> /dev/null; then
    echo -e "${GREEN}✅ Supabase CLI installed${NC}"
    supabase --version
else
    echo -e "${RED}❌ Supabase CLI not found${NC}"
    echo "   Install: npm install -g supabase"
    ERRORS=$((ERRORS + 1))
fi
echo ""

# Check migration files
echo "Checking migration files..."
MIGRATIONS=(
    "supabase/migrations/20251124000001_create_generation_jobs_table.sql"
    "supabase/migrations/20251124000002_create_generation_context_rpc.sql"
    "supabase/migrations/20251124000003_create_rate_limit_secure_function.sql"
    "supabase/migrations/20251124000004_add_stuck_job_recovery.sql"
)

for migration in "${MIGRATIONS[@]}"; do
    if [ -f "$migration" ]; then
        echo -e "${GREEN}✅ $(basename $migration)${NC}"
    else
        echo -e "${RED}❌ Missing: $(basename $migration)${NC}"
        ERRORS=$((ERRORS + 1))
    fi
done
echo ""

# Check edge function files
echo "Checking edge function files..."
FUNCTIONS=(
    "supabase/functions/enqueue-generation-job/index.ts"
    "supabase/functions/get-generation-job-status/index.ts"
    "supabase/functions/process-generation-jobs/index.ts"
    "supabase/functions/ai-generate-text/index.ts"
)

for func in "${FUNCTIONS[@]}"; do
    if [ -f "$func" ]; then
        echo -e "${GREEN}✅ $(basename $(dirname $func))${NC}"
    else
        echo -e "${RED}❌ Missing: $func${NC}"
        ERRORS=$((ERRORS + 1))
    fi
done
echo ""

# Check if linked to Supabase project
echo "Checking Supabase project link..."
if supabase projects list &> /dev/null 2>&1; then
    echo -e "${GREEN}✅ Linked to Supabase project${NC}"
    supabase projects list
else
    echo -e "${YELLOW}⚠️  Not linked to a Supabase project${NC}"
    echo "   Run: supabase link --project-ref [your-project-ref]"
    echo "   Or set SUPABASE_ACCESS_TOKEN environment variable"
fi
echo ""

# Summary
if [ $ERRORS -eq 0 ]; then
    echo -e "${GREEN}✅ All prerequisites verified!${NC}"
    echo ""
    echo "Ready to deploy. Run:"
    echo "  ./scripts/deploy-resilient-ai.sh"
    exit 0
else
    echo -e "${RED}❌ Found $ERRORS error(s). Please fix before deploying.${NC}"
    exit 1
fi











