-- Update subscription product IDs from dev_unlimited_pro to unlimited_monthly
-- This migration updates existing subscription records to use the correct
-- $29.99/month unlimited plan product identifier

UPDATE subscriptions
SET product_id = 'unlimited_monthly'
WHERE product_id = 'dev_unlimited_pro';

-- Log the number of records updated
-- Migration will complete successfully even if no records were updated
-- (this is expected for fresh databases)

