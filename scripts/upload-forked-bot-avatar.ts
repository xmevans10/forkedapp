#!/usr/bin/env ts-node

/**
 * Upload Forked Bot Avatar
 * Uploads the robot chef avatar image to Supabase storage and updates the user profile
 */

import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';
import sharp from 'sharp';

// Load environment variables
const envPaths = [
  path.resolve(__dirname, '../.env.local'),
  path.resolve(__dirname, '../.env'),
  path.resolve(process.cwd(), '.env.local'),
  path.resolve(process.cwd(), '.env'),
];

for (const envPath of envPaths) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
    break;
  }
}

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const botUserId = 'facbfa0d-60b0-43c2-8fb2-28d8192f5670';

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing required environment variables:');
  console.error('   EXPO_PUBLIC_SUPABASE_URL:', !!supabaseUrl);
  console.error('   SUPABASE_SERVICE_ROLE_KEY:', !!supabaseServiceKey);
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

async function uploadAvatar() {
  console.log('🤖 Uploading Forked Bot Avatar...');
  console.log(`   Bot User ID: ${botUserId}`);

  // Read the image file
  const imagePath = path.resolve(__dirname, '../ChatGPT Image Nov 11, 2025, 11_47_01 AM.png');
  
  if (!fs.existsSync(imagePath)) {
    console.error(`❌ Image file not found: ${imagePath}`);
    process.exit(1);
  }

  console.log(`📁 Reading image from: ${imagePath}`);
  const originalBuffer = fs.readFileSync(imagePath);
  const originalSizeKB = (originalBuffer.length / 1024).toFixed(2);
  console.log(`   Original file size: ${originalSizeKB} KB`);

  // Compress the image
  console.log(`🗜️  Compressing image...`);
  const compressedBuffer = await sharp(originalBuffer)
    .resize(512, 512, {
      fit: 'contain',
      background: { r: 249, g: 245, b: 236, alpha: 1 }, // Warm cream background (#F9F5EC)
    })
    .png({ quality: 90, compressionLevel: 9 })
    .toBuffer();

  const compressedSizeKB = (compressedBuffer.length / 1024).toFixed(2);
  const savings = ((1 - compressedBuffer.length / originalBuffer.length) * 100).toFixed(1);
  console.log(`   Compressed file size: ${compressedSizeKB} KB (${savings}% reduction)`);

  const imageBuffer = compressedBuffer;

  // Generate filename
  const fileName = `forked-bot-avatar-${Date.now()}.png`;
  const filePath = `${botUserId}/${fileName}`;

  console.log(`📤 Uploading to storage...`);
  console.log(`   Bucket: avatars`);
  console.log(`   Path: ${filePath}`);

  // Upload to Supabase storage
  const { data: uploadData, error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(filePath, imageBuffer, {
      contentType: 'image/png',
      upsert: true,
    });

  if (uploadError) {
    console.error('❌ Upload error:', uploadError);
    process.exit(1);
  }

  console.log('✅ Image uploaded successfully');

  // Get public URL
  const { data: { publicUrl } } = supabase.storage
    .from('avatars')
    .getPublicUrl(filePath);

  console.log(`🔗 Public URL: ${publicUrl}`);

  // Update user profile
  console.log('\n📝 Updating user profile...');
  const { data: userData, error: updateError } = await supabase
    .from('users')
    .update({ avatar_url: publicUrl })
    .eq('id', botUserId)
    .select()
    .single();

  if (updateError) {
    console.error('❌ Update error:', updateError);
    process.exit(1);
  }

  console.log('✅ User profile updated successfully!');
  console.log(`   Avatar URL: ${userData.avatar_url}`);
  console.log('\n✨ All done! Forked Bot now has a new avatar.');
}

uploadAvatar()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });

