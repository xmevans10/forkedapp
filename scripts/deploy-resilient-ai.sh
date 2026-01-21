#!/bin/bash
# Deployment script for Resilient AI Generation Architecture
# Execute this script to deploy all migrations and edge functions

set -e  # Exit on error

echo "🚀 Deploying Resilient AI Generation Architecture"
echo "================================================"
echo ""

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check if Supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    echo -e "${RED}❌ Supabase CLI not found. Please install it first:${NC}"
    echo "   npm install -g supabase"
    exit 1
fi

echo -e "${GREEN}✅ Supabase CLI found${NC}"
echo ""

# Check if linked to a project
if ! supabase projects list &> /dev/null; then
    echo -e "${YELLOW}⚠️  Not linked to a Supabase project${NC}"
    echo "   Please link your project first:"
    echo "   supabase link --project-ref [your-project-ref]"
    echo ""
    read -p "Continue anyway? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

echo ""
echo "📦 Step 1: Applying Database Migrations"
echo "----------------------------------------"
echo ""

# Verify migrations exist
MIGRATIONS=(
    "supabase/migrations/20251124000001_create_generation_jobs_table.sql"
    "supabase/migrations/20251124000002_create_generation_context_rpc.sql"
    "supabase/migrations/20251124000003_create_rate_limit_secure_function.sql"
    "supabase/migrations/20251124000004_add_stuck_job_recovery.sql"
)

for migration in "${MIGRATIONS[@]}"; do
    if [ ! -f "$migration" ]; then
        echo -e "${RED}❌ Migration file not found: $migration${NC}"
        exit 1
    fi
done

echo -e "${GREEN}✅ All migration files found${NC}"
echo ""

# Apply migrations
echo "Applying migrations..."
if supabase db push; then
    echo -e "${GREEN}✅ Migrations applied successfully${NC}"
else
    echo -e "${RED}❌ Migration failed${NC}"
    exit 1
fi

echo ""
echo "🔧 Step 2: Deploying Edge Functions"
echo "-----------------------------------"
echo ""

# Deploy edge functions
FUNCTIONS=(
    "enqueue-generation-job"
    "get-generation-job-status"
    "process-generation-jobs"
    "ai-generate-text"
    "ai-generate-image"
)

for func in "${FUNCTIONS[@]}"; do
    if [ ! -d "supabase/functions/$func" ]; then
        echo -e "${YELLOW}⚠️  Function directory not found: $func${NC}"
        continue
    fi
    
    echo "Deploying $func..."
    if supabase functions deploy "$func"; then
        echo -e "${GREEN}✅ $func deployed successfully${NC}"
    else
        echo -e "${RED}❌ Failed to deploy $func${NC}"
        exit 1
    fi
    echo ""
done

echo ""
echo "🔍 Step 3: Validate Production Configuration"
echo "--------------------------------------------"
echo ""

# Check if validation script exists
if [ ! -f "scripts/validate-production-config.ts" ]; then
    echo -e "${YELLOW}⚠️  Validation script not found: scripts/validate-production-config.ts${NC}"
    echo "   Skipping validation - run manually after deployment"
else
    echo "Running production configuration validation..."
    if npx ts-node scripts/validate-production-config.ts; then
        echo -e "${GREEN}✅ Production configuration validation passed${NC}"
    else
        echo -e "${RED}❌ Production configuration validation failed${NC}"
        echo -e "${YELLOW}⚠️  Deployment may not work correctly in production${NC}"
        echo "   Fix the issues above before proceeding"
        exit 1
    fi
fi

echo ""
echo "✅ Deployment Complete!"
echo "======================"
echo ""
echo "Next steps:"
echo "1. Test the deployment using the commands in DEPLOYMENT_CHECKLIST.md"
echo "2. Set up worker cron job (optional but recommended)"
echo "3. Monitor logs: supabase functions logs [function-name]"
echo "4. Check job queue: SELECT * FROM generation_jobs ORDER BY created_at DESC LIMIT 10;"
echo ""
echo "For rollback instructions, see DEPLOYMENT_CHECKLIST.md"



