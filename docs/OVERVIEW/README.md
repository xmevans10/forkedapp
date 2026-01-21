# Server-Side Entitlement Mutations

- All mutations to `user_entitlements` now happen exclusively on the backend via Supabase RPCs and Edge Functions. Client code must not perform inserts or updates on that table directly.
- The React client requests quota/entitlement context with the `get_user_generation_context` RPC (wrapped by `checkRecipeQuota`) before every recipe generation, and queues work through the `enqueue-generation-job` Edge Function. These calls keep local state in sync without adjusting quota counts in the client.
- Superwall updates call `syncSuperwallSubscriptionEntitlements`, which forwards the payload to the server via the `sync_superwall_subscription_status` RPC (a safe no-op until the backend ships). This RPC owns translating Superwall states into entitlements/quota rows.
- New features that need entitlement or quota mutations should add/extend server RPCs or functions; update the client to invoke those APIs rather than touching Supabase tables from the device.
