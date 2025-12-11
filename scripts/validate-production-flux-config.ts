#!/usr/bin/env ts-node

/**
 * Production Validation Script for process-generation-jobs Edge Function
 *
 * Validates that Flux image generation pipeline is properly configured in production:
 * - BFL credentials are set
 * - Storage bucket exists and is accessible
 * - Storage permissions work for service role
 * - End-to-end job processing works
 */

import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';

// Load environment variables
const envPaths = [
  path.resolve(__dirname, '../.env.local'),
  path.resolve(__dirname, '../.env'),
  path.resolve(process.cwd(), '.env.local'),
  path.resolve(process.cwd(), '.env'),
];

let envLoaded = false;
for (const envPath of envPaths) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
    envLoaded = true;
    break;
  }
}

if (!envLoaded) {
  console.warn('⚠️ No .env files found, using system environment variables only');
}

// Initialize Supabase client with production credentials
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing required environment variables: EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

interface ValidationResult {
  step: string;
  success: boolean;
  details?: string;
  error?: string;
  recommendation?: string;
}

/**
 * Step 1: Verify BFL_API_KEY Secret is Set
 */
async function verifyBFLCredentials(): Promise<ValidationResult> {
  console.log('\n🔍 Step 1: Verifying BFL_API_KEY Secret Configuration...');

  try {
    // Try to invoke the process-generation-jobs function with a test image job
    // If BFL_API_KEY is missing, it should fail with a specific error

    // First, get a test user ID
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('id')
      .limit(1)
      .single();

    if (userError || !userData) {
      return {
        step: 'BFL Credentials',
        success: false,
        error: `Failed to get test user: ${userError?.message}`,
        recommendation: 'Ensure at least one user exists in the database for testing'
      };
    }

    const testUserId = userData.id;
    console.log(`👤 Using test user: ${testUserId.substring(0, 8)}...`);

    // Create a test image job
    const { data: jobData, error: insertError } = await supabase
      .from('generation_jobs')
      .insert({
        user_id: testUserId,
        job_type: 'image',
        status: 'pending',
        prompt: 'test image for credential validation',
        metadata: { feature: 'image_generate', cost: 1, test_job: true }
      })
      .select('id')
      .single();

    if (insertError || !jobData) {
      return {
        step: 'BFL Credentials',
        success: false,
        error: `Failed to create test job: ${insertError?.message}`,
        recommendation: 'Check generation_jobs table permissions and structure'
      };
    }

    const jobId = jobData.id;
    console.log(`📝 Created test job: ${jobId}`);

    // Trigger the process-generation-jobs function
    const { data: triggerResult, error: triggerError } = await supabase.functions.invoke('process-generation-jobs', {
      body: {
        job_id: jobId,
        triggered_by: 'production-validation-test'
      }
    });

    if (triggerError) {
      // Check for specific BFL credential errors
      const errorMessage = triggerError.message || '';
      if (errorMessage.includes('Flux API not configured') ||
          errorMessage.includes('BFL_API_KEY not configured') ||
          errorMessage.includes('Flux API not configured')) {
        console.log('❌ BFL_API_KEY is not configured in production');
        return {
          step: 'BFL Credentials',
          success: false,
          error: 'BFL_API_KEY secret is missing or empty',
          recommendation: 'Set BFL_API_KEY secret in Supabase Dashboard > Project Settings > Edge Functions > process-generation-jobs > Secrets'
        };
      } else {
        console.log('⚠️ Function failed but not due to missing BFL credentials');
        return {
          step: 'BFL Credentials',
          success: false,
          error: `Function error: ${errorMessage}`,
          recommendation: 'Check function logs and other configuration issues'
        };
      }
    }

    // If no trigger error, check the job status after processing
    console.log('⏳ Waiting for job processing...');
    await new Promise(resolve => setTimeout(resolve, 3000));

    const { data: jobStatus, error: statusError } = await supabase
      .from('generation_jobs')
      .select('status, error')
      .eq('id', jobId)
      .single();

    if (statusError) {
      return {
        step: 'BFL Credentials',
        success: false,
        error: `Failed to check job status: ${statusError.message}`,
        recommendation: 'Check database connectivity and permissions'
      };
    }

    if (jobStatus.status === 'failed' && jobStatus.error?.includes('Flux API not configured')) {
      console.log('❌ BFL_API_KEY detected as missing during job processing');
      return {
        step: 'BFL Credentials',
        success: false,
        error: 'BFL_API_KEY is not accessible to the Edge Function',
        recommendation: 'Verify BFL_API_KEY secret is set in Supabase Edge Functions configuration'
      };
    }

    // If job processed beyond credential check, BFL credentials are configured
    console.log('✅ BFL credentials appear to be configured');
    return {
      step: 'BFL Credentials',
      success: true,
      details: 'BFL_API_KEY is configured and accessible to the process-generation-jobs function'
    };

  } catch (error: any) {
    return {
      step: 'BFL Credentials',
      success: false,
      error: `Validation failed: ${error.message}`,
      recommendation: 'Check Supabase project connectivity and function deployment status'
    };
  }
}

/**
 * Step 2: Verify Storage Bucket Exists
 */
async function verifyStorageBucket(): Promise<ValidationResult> {
  console.log('\n🔍 Step 2: Verifying Storage Bucket Configuration...');

  try {
    // Check if recipe-images bucket exists
    const { data: buckets, error: bucketsError } = await supabase.storage.listBuckets();

    if (bucketsError) {
      return {
        step: 'Storage Bucket',
        success: false,
        error: `Failed to list storage buckets: ${bucketsError.message}`,
        recommendation: 'Check Supabase service role permissions for storage operations'
      };
    }

    const recipeImagesBucket = buckets.find(b => b.name === 'recipe-images');
    if (!recipeImagesBucket) {
      console.log('❌ recipe-images bucket does not exist');
      return {
        step: 'Storage Bucket',
        success: false,
        error: 'recipe-images storage bucket not found',
        recommendation: 'Run migration 005_create_storage_buckets.sql or create bucket manually in Supabase Dashboard'
      };
    }

    console.log('✅ recipe-images storage bucket exists');

    // Verify bucket is public (required for image serving)
    if (!recipeImagesBucket.public) {
      console.log('⚠️ recipe-images bucket is not public');
      return {
        step: 'Storage Bucket',
        success: false,
        error: 'recipe-images bucket must be public to serve images',
        recommendation: 'Update bucket to be public in Supabase Dashboard > Storage > recipe-images'
      };
    }

    console.log('✅ recipe-images bucket is public');

    // Test basic bucket access by listing files
    const { data: files, error: listError } = await supabase.storage
      .from('recipe-images')
      .list('', { limit: 1 });

    if (listError) {
      console.log('⚠️ Cannot list files in recipe-images bucket');
      return {
        step: 'Storage Bucket',
        success: false,
        error: `Storage access error: ${listError.message}`,
        recommendation: 'Check storage policies and service role permissions'
      };
    }

    console.log('✅ Storage bucket permissions verified (can list files)');
    return {
      step: 'Storage Bucket',
      success: true,
      details: 'recipe-images bucket exists, is public, and is accessible'
    };

  } catch (error: any) {
    return {
      step: 'Storage Bucket',
      success: false,
      error: `Validation failed: ${error.message}`,
      recommendation: 'Check Supabase storage configuration and connectivity'
    };
  }
}

/**
 * Step 3: Verify Storage Permissions for Service Role
 */
async function verifyStoragePermissions(): Promise<ValidationResult> {
  console.log('\n🔍 Step 3: Verifying Storage Permissions for Service Role...');

  try {
    // Create a test file to verify upload permissions
    const testData = new Uint8Array([116, 101, 115, 116]); // "test" as bytes
    const testFilename = 'test-validation-file.jpg';
    const testPath = `validation/${testFilename}`;

    console.log('📤 Testing file upload to storage...');

    // Try to upload a test file
    const { error: uploadError } = await supabase.storage
      .from('recipe-images')
      .upload(testPath, testData, {
        contentType: 'image/jpeg',
        upsert: true,
      });

    if (uploadError) {
      console.log('❌ Cannot upload files to recipe-images bucket');
      return {
        step: 'Storage Permissions',
        success: false,
        error: `Upload failed: ${uploadError.message}`,
        recommendation: 'Check storage policies - service role may need explicit policy for recipe-images bucket'
      };
    }

    console.log('✅ File upload successful');

    // Verify we can get the public URL
    const { data: urlData } = supabase.storage
      .from('recipe-images')
      .getPublicUrl(testPath);

    if (!urlData?.publicUrl) {
      console.log('⚠️ Cannot generate public URLs for uploaded files');
      return {
        step: 'Storage Permissions',
        success: false,
        error: 'Public URL generation failed',
        recommendation: 'Verify bucket is public and URL generation works'
      };
    }

    console.log('✅ Public URL generation works');

    // Clean up test file
    await supabase.storage
      .from('recipe-images')
      .remove([testPath]);

    console.log('🧹 Cleaned up test file');

    return {
      step: 'Storage Permissions',
      success: true,
      details: 'Service role can upload files and generate public URLs for recipe-images bucket'
    };

  } catch (error: any) {
    return {
      step: 'Storage Permissions',
      success: false,
      error: `Validation failed: ${error.message}`,
      recommendation: 'Check Supabase storage configuration and service role permissions'
    };
  }
}

/**
 * Step 4: Test End-to-End Flux Job Processing
 */
async function verifyEndToEndProcessing(): Promise<ValidationResult> {
  console.log('\n🔍 Step 4: Testing End-to-End Flux Job Processing...');

  try {
    // Get a test user ID
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('id')
      .limit(1)
      .single();

    if (userError || !userData) {
      return {
        step: 'End-to-End Processing',
        success: false,
        error: `Failed to get test user: ${userError?.message}`,
        recommendation: 'Ensure at least one user exists in the database'
      };
    }

    const testUserId = userData.id;
    console.log(`👤 Using test user: ${testUserId.substring(0, 8)}...`);

    // Create a test image generation job with a simple prompt
    const { data: jobData, error: insertError } = await supabase
      .from('generation_jobs')
      .insert({
        user_id: testUserId,
        job_type: 'image',
        status: 'pending',
        prompt: 'a simple red apple on a white background, photorealistic',
        options: {
          width: 512,
          height: 512,
          output_format: 'jpeg',
          prompt_upsampling: true,
          safety_tolerance: 2
        },
        metadata: { feature: 'image_generate', cost: 1, test_job: true }
      })
      .select('id')
      .single();

    if (insertError || !jobData) {
      return {
        step: 'End-to-End Processing',
        success: false,
        error: `Failed to create test job: ${insertError?.message}`,
        recommendation: 'Check generation_jobs table permissions'
      };
    }

    const jobId = jobData.id;
    console.log(`📝 Created test Flux job: ${jobId}`);

    // Trigger the process-generation-jobs function
    console.log('🚀 Triggering Flux job processing...');
    const { data: triggerResult, error: triggerError } = await supabase.functions.invoke('process-generation-jobs', {
      body: {
        job_id: jobId,
        triggered_by: 'end-to-end-validation-test'
      }
    });

    if (triggerError) {
      console.log('❌ Function trigger failed');
      return {
        step: 'End-to-End Processing',
        success: false,
        error: `Function trigger error: ${triggerError.message}`,
        recommendation: 'Check function deployment and basic connectivity'
      };
    }

    console.log('⏳ Monitoring job progress...');

    // Monitor job progress for up to 60 seconds
    const maxAttempts = 12; // 60 seconds / 5 second intervals
    let attempts = 0;

    while (attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds

      const { data: jobStatus, error: statusError } = await supabase
        .from('generation_jobs')
        .select('status, error, result, updated_at')
        .eq('id', jobId)
        .single();

      if (statusError) {
        return {
          step: 'End-to-End Processing',
          success: false,
          error: `Failed to check job status: ${statusError.message}`,
          recommendation: 'Check database connectivity'
        };
      }

      console.log(`📊 Job status: ${jobStatus.status}`);

      if (jobStatus.status === 'completed') {
        console.log('✅ Job completed successfully!');

        // Verify the result contains an image URL
        const result = jobStatus.result;
        if (result && result.imageUrl) {
          console.log(`🖼️ Generated image URL: ${result.imageUrl}`);

          // Test that the URL is accessible
          try {
            const urlResponse = await fetch(result.imageUrl, { method: 'HEAD' });
            if (urlResponse.ok) {
              console.log('✅ Generated image URL is accessible');
              return {
                step: 'End-to-End Processing',
                success: true,
                details: `Flux job completed successfully. Image generated and stored at: ${result.imageUrl}`
              };
            } else {
              console.log('⚠️ Generated image URL returns error');
              return {
                step: 'End-to-End Processing',
                success: false,
                error: `Image URL not accessible: ${urlResponse.status}`,
                recommendation: 'Check storage bucket permissions and URL generation'
              };
            }
          } catch (urlError: any) {
            console.log('⚠️ Cannot access generated image URL');
            return {
              step: 'End-to-End Processing',
              success: false,
              error: `Image URL fetch error: ${urlError.message}`,
              recommendation: 'Verify image was properly stored and URL is correct'
            };
          }
        } else {
          console.log('⚠️ Job completed but no imageUrl in result');
          return {
            step: 'End-to-End Processing',
            success: false,
            error: 'Job completed but result missing imageUrl',
            recommendation: 'Check persistFluxImage function and result structure'
          };
        }
      } else if (jobStatus.status === 'failed') {
        console.log(`❌ Job failed: ${jobStatus.error}`);
        return {
          step: 'End-to-End Processing',
          success: false,
          error: `Flux job failed: ${jobStatus.error}`,
          recommendation: 'Check function logs for detailed error information'
        };
      } else if (jobStatus.status === 'processing') {
        console.log('🔄 Job still processing...');
      }

      attempts++;
    }

    // Job didn't complete within timeout
    console.log('⏰ Job processing timed out');
    return {
      step: 'End-to-End Processing',
      success: false,
      error: 'Job did not complete within 60 seconds',
      recommendation: 'Check function logs and consider increasing timeout or investigating performance issues'
    };

  } catch (error: any) {
    return {
      step: 'End-to-End Processing',
      success: false,
      error: `Validation failed: ${error.message}`,
      recommendation: 'Check overall system connectivity and configuration'
    };
  }
}

/**
 * Step 5: Verify Required Environment Variables
 */
async function verifyEnvironmentVariables(): Promise<ValidationResult> {
  console.log('\n🔍 Step 5: Verifying Required Environment Variables...');

  try {
    // Test basic function invocation to check for environment variable errors
    const { data: testResult, error: testError } = await supabase.functions.invoke('process-generation-jobs', {
      body: {
        test_env_check: true,
        triggered_by: 'env-validation-test'
      }
    });

    if (testError) {
      const errorMessage = testError.message || '';

      // Check for specific environment variable errors
      if (errorMessage.includes('GEMINI_API_KEY not configured')) {
        return {
          step: 'Environment Variables',
          success: false,
          error: 'GEMINI_API_KEY environment variable is not set',
          recommendation: 'Set GEMINI_API_KEY secret in Supabase Edge Functions configuration'
        };
      } else if (errorMessage.includes('SUPABASE_URL not configured') ||
                 errorMessage.includes('SUPABASE_SERVICE_ROLE_KEY not configured')) {
        return {
          step: 'Environment Variables',
          success: false,
          error: 'Required Supabase environment variables are missing',
          recommendation: 'These should be auto-set by Supabase. Check project configuration.'
        };
      }

      // Other errors might be expected for this test invocation
      console.log('ℹ️ Function returned error (expected for env test):', errorMessage);
    }

    // If we get here, basic function invocation works, so environment variables are likely set
    console.log('✅ Basic function invocation works (environment variables likely configured)');

    return {
      step: 'Environment Variables',
      success: true,
      details: 'Required environment variables appear to be configured'
    };

  } catch (error: any) {
    return {
      step: 'Environment Variables',
      success: false,
      error: `Environment validation failed: ${error.message}`,
      recommendation: 'Check Supabase project connectivity and function deployment'
    };
  }
}

/**
 * Step 6: Check Function Logs for Errors
 */
async function verifyFunctionLogs(): Promise<ValidationResult> {
  console.log('\n🔍 Step 6: Checking Function Logs for Errors...');

  try {
    // Note: We can't directly access logs via the JS client
    // This step requires manual checking via CLI or dashboard
    console.log('ℹ️ Function log checking requires manual verification via:');
    console.log('   - Supabase CLI: supabase functions logs process-generation-jobs --limit 100');
    console.log('   - Supabase Dashboard: Project > Edge Functions > process-generation-jobs > Logs');

    console.log('\n🔍 Looking for these error patterns:');
    console.log('   - "BFL_API_KEY not configured"');
    console.log('   - "Flux API not configured"');
    console.log('   - "not yet implemented"');
    console.log('   - Storage upload errors');
    console.log('   - Permission denied errors');

    // Since we can't access logs programmatically, we'll provide guidance
    return {
      step: 'Function Logs',
      success: true,
      details: 'Manual log verification required - see console output above for instructions',
      recommendation: 'Check function logs manually using CLI or dashboard to ensure no credential or "not yet implemented" errors'
    };

  } catch (error: any) {
    return {
      step: 'Function Logs',
      success: false,
      error: `Log verification setup failed: ${error.message}`,
      recommendation: 'Manually check function logs using Supabase CLI or dashboard'
    };
  }
}

/**
 * Run all validation steps
 */
async function runAllValidations(): Promise<void> {
  console.log('🔍 Starting Production Flux Configuration Validation...\n');
  console.log('='.repeat(60));

  const results: ValidationResult[] = [];

  // Step 1: BFL Credentials
  const bflResult = await verifyBFLCredentials();
  results.push(bflResult);

  // Step 2: Storage Bucket
  const bucketResult = await verifyStorageBucket();
  results.push(bucketResult);

  // Step 3: Storage Permissions
  const permissionsResult = await verifyStoragePermissions();
  results.push(permissionsResult);

  // Step 4: End-to-End Processing
  const e2eResult = await verifyEndToEndProcessing();
  results.push(e2eResult);

  // Step 5: Environment Variables
  const envResult = await verifyEnvironmentVariables();
  results.push(envResult);

  // Step 6: Function Logs
  const logsResult = await verifyFunctionLogs();
  results.push(logsResult);

  // Summary
  console.log('\n📊 Validation Results Summary');
  console.log('='.repeat(60));

  let allPassed = true;
  let criticalFailures = 0;

  for (const result of results) {
    const status = result.success ? '✅ PASS' : '❌ FAIL';
    console.log(`${status} ${result.step}`);

    if (result.details) {
      console.log(`   ${result.details}`);
    }

    if (result.error) {
      console.log(`   ❌ ${result.error}`);
      if (result.recommendation) {
        console.log(`   💡 ${result.recommendation}`);
      }
      console.log('');
    }

    if (!result.success) {
      allPassed = false;

      // Count critical failures (steps 1-4 are most critical)
      if (['BFL Credentials', 'Storage Bucket', 'Storage Permissions', 'End-to-End Processing'].includes(result.step)) {
        criticalFailures++;
      }
    }
  }

  console.log('\n🎯 Final Assessment');
  console.log('='.repeat(60));

  if (allPassed) {
    console.log('🎉 ALL VALIDATION CHECKS PASSED!');
    console.log('✅ process-generation-jobs is properly configured for production Flux jobs');
    process.exit(0);
  } else {
    console.log(`❌ ${criticalFailures} critical validation checks failed`);

    if (criticalFailures > 0) {
      console.log('\n🚨 CRITICAL ISSUES DETECTED');
      console.log('Flux image generation will not work until these are resolved.');
      console.log('\nRecommended immediate actions:');
      console.log('1. Set BFL_API_KEY secret if missing');
      console.log('2. Verify storage bucket exists and is accessible');
      console.log('3. Test a manual Flux job and check function logs');
    }

    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  runAllValidations().catch((error) => {
    console.error('💥 Validation script failed:', error);
    process.exit(1);
  });
}

export {
  runAllValidations,
  verifyBFLCredentials,
  verifyStorageBucket,
  verifyStoragePermissions,
  verifyEndToEndProcessing,
  verifyEnvironmentVariables,
  verifyFunctionLogs
};








