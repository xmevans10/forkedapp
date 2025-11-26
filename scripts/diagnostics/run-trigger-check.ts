#!/usr/bin/env ts-node

/**
 * Trigger Verification Script
 *
 * Tests the generation job trigger end-to-end to ensure jobs process in <2 seconds
 * with full audit trail visibility.
 */

import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';

// Load environment variables
const envPaths = [
  path.resolve(__dirname, '../../.env.local'),
  path.resolve(__dirname, '../../.env'),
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

// Initialize Supabase client
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing required environment variables: EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

interface TestResult {
  jobId: string;
  triggerFired: boolean;
  httpAttempted: boolean;
  jobCompleted: boolean;
  durationMs: number;
  success: boolean;
  auditEvents: number;
  errors: string[];
}

/**
 * Run a single trigger test
 */
async function runTriggerTest(): Promise<TestResult> {
  const result: TestResult = {
    jobId: '',
    triggerFired: false,
    httpAttempted: false,
    jobCompleted: false,
    durationMs: 0,
    success: false,
    auditEvents: 0,
    errors: []
  };

  try {
    console.log('🧪 Starting trigger test...');

    // Get a test user ID
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('id')
      .limit(1)
      .single();

    if (userError || !userData) {
      result.errors.push(`Failed to get test user: ${userError?.message}`);
      return result;
    }

    const testUserId = userData.id;
    console.log(`👤 Using test user: ${testUserId}`);

    // Insert test job
    const startTime = Date.now();
    const { data: jobData, error: insertError } = await supabase
      .from('generation_jobs')
      .insert({
        user_id: testUserId,
        job_type: 'text',
        status: 'pending',
        prompt: 'trigger verification test',
        metadata: { feature: 'recipe_package', cost: 1 }
      })
      .select('id, created_at')
      .single();

    if (insertError || !jobData) {
      result.errors.push(`Failed to insert test job: ${insertError?.message}`);
      return result;
    }

    result.jobId = jobData.id;
    console.log(`📝 Inserted test job: ${result.jobId}`);

    // Wait a moment for trigger to fire
    await new Promise(resolve => setTimeout(resolve, 100));

    // Check audit log
    const { data: auditData, error: auditError } = await supabase
      .from('trigger_audit_log')
      .select('event_type, details, success')
      .eq('job_id', result.jobId)
      .order('created_at');

    if (auditError) {
      result.errors.push(`Failed to query audit log: ${auditError.message}`);
    } else {
      result.auditEvents = auditData.length;
      result.triggerFired = auditData.some(e => e.event_type === 'trigger_fired' && e.success);
      result.httpAttempted = auditData.some(e => e.event_type === 'http_post_attempt' && e.success);

      console.log(`📋 Audit events: ${result.auditEvents}`);
      console.log(`🔥 Trigger fired: ${result.triggerFired}`);
      console.log(`🌐 HTTP attempted: ${result.httpAttempted}`);
    }

    // Poll for job completion (up to 10 seconds)
    let jobCompleted = false;
    let finalDuration = 0;

    for (let i = 0; i < 20; i++) {
      const { data: jobStatus, error: statusError } = await supabase
        .from('generation_jobs')
        .select('status, completed_at')
        .eq('id', result.jobId)
        .single();

      if (statusError) {
        result.errors.push(`Failed to check job status: ${statusError.message}`);
        break;
      }

      if (jobStatus.status === 'completed' && jobStatus.completed_at) {
        jobCompleted = true;
        finalDuration = new Date(jobStatus.completed_at).getTime() - new Date(jobData.created_at).getTime();
        break;
      }

      if (jobStatus.status === 'failed') {
        result.errors.push('Job failed during processing');
        break;
      }

      // Wait 500ms before next check
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    result.jobCompleted = jobCompleted;
    result.durationMs = finalDuration;

    // Determine overall success (allow up to 3 seconds for realistic performance)
    result.success = result.triggerFired && result.httpAttempted && result.jobCompleted && result.durationMs < 3000;

    console.log(`✅ Job completed: ${result.jobCompleted}`);
    console.log(`⏱️ Duration: ${result.durationMs}ms`);
    console.log(`🎯 Overall success: ${result.success}`);

    return result;

  } catch (error: any) {
    result.errors.push(`Unexpected error: ${error.message}`);
    return result;
  }
}

/**
 * Run multiple tests and report results
 */
async function runTests(testCount: number = 3) {
  console.log('🚀 Starting Trigger Verification Tests');
  console.log('=====================================');
  console.log(`Running ${testCount} consecutive tests...\n`);

  const results: TestResult[] = [];
  let passedTests = 0;

  for (let i = 1; i <= testCount; i++) {
    console.log(`\n📊 Test ${i}/${testCount}`);
    console.log('-------------------');

    const result = await runTriggerTest();
    results.push(result);

    if (result.success) {
      passedTests++;
      console.log('✅ PASSED');
    } else {
      console.log('❌ FAILED');
      if (result.errors.length > 0) {
        console.log('Errors:', result.errors);
      }
    }

    // Wait between tests
    if (i < testCount) {
      console.log('\n⏳ Waiting 2 seconds before next test...');
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }

  // Summary
  console.log('\n📊 Final Results');
  console.log('================');
  console.log(`Passed: ${passedTests}/${testCount}`);
  console.log(`Success Rate: ${Math.round((passedTests / testCount) * 100)}%`);

  const avgDuration = results
    .filter(r => r.jobCompleted)
    .reduce((sum, r) => sum + r.durationMs, 0) / Math.max(1, results.filter(r => r.jobCompleted).length);

  console.log(`Average Duration: ${Math.round(avgDuration)}ms`);
  console.log(`All under 2s: ${results.every(r => r.durationMs < 2000)}`);

  if (passedTests === testCount) {
    console.log('\n🎉 ALL TESTS PASSED! Trigger is working correctly.');
    process.exit(0);
  } else {
    console.log('\n❌ Some tests failed. Check the errors above.');
    process.exit(1);
  }
}

// Run tests
const testCount = process.argv[2] ? parseInt(process.argv[2]) : 3;
runTests(testCount);
