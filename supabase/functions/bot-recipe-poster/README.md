# Bot Recipe Poster Function

This Supabase Edge Function generates and posts bot recipes automatically. It's designed to be called by GitHub Actions without authentication.

## Trigger Mechanism

**GitHub Actions** is the sole trigger mechanism for this function, running every 4 hours via the workflow at `/.github/workflows/bot-recipes.yml`. The Supabase cron configuration has been removed to prevent duplicate recipe generation.

## Deployment

To deploy this function with public access (no authentication required):

```bash
# Option 1: Use the npm script
npm run deploy:bot-function

# Option 2: Use the deployment script directly
./scripts/deploy-bot-function.sh

# Option 3: Manual deployment
supabase functions deploy bot-recipe-poster --no-verify-jwt
```

## Important Notes

- This function is deployed with `--no-verify-jwt` to allow public access
- It uses the service role key internally for database operations
- It's designed to be called by GitHub Actions without authentication headers
- The function generates recipes using Gemini AI and images using BFL API

## Environment Variables Required

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `BOT_USER_ID`
- `GEMINI_API_KEY`
- `BFL_API_KEY`

## Testing

After deployment, test the function:

```bash
curl -X POST \
  "$SUPABASE_URL/functions/v1/bot-recipe-poster" \
  -H "Content-Type: application/json"
```

This should return a successful response without requiring authentication headers.
