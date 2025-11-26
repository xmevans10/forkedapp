#!/usr/bin/env ts-node

/**
 * Generate High-Resolution Recipe Card PNG
 * Fetches a recipe from the database and renders it as a high-quality PNG image
 * for use in paywalls and marketing materials
 */

import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';
import puppeteer from 'puppeteer';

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

// Initialize Supabase client
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('❌ Missing required environment variables:');
  console.error('  EXPO_PUBLIC_SUPABASE_URL:', supabaseUrl ? '✅' : '❌');
  console.error('  EXPO_PUBLIC_SUPABASE_ANON_KEY:', supabaseAnonKey ? '✅' : '❌');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

interface RecipeData {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  prep_time: number | null;
  cook_time: number | null;
  servings: number | null;
  difficulty: 'easy' | 'medium' | 'hard' | null;
  style: string | null;
  dietary_tags: string[];
  custom_tags: string[];
  author_username: string;
  author_display_name: string | null;
  author_avatar_url: string | null;
  likes_count: number;
}

/**
 * Fetch recipe from database
 */
async function fetchRecipe(): Promise<RecipeData | null> {
  console.log('🔍 Searching for recipe: "grilled lamb chops" by "emma thompson"...');

  // First, try to find the user by username or display_name
  let userId: string | null = null;

  // Try username first (common patterns: emma_thompson, emmathompson, emma-thompson)
  const usernameVariants = ['emma_thompson', 'emmathompson', 'emma-thompson', 'emma thompson'];
  for (const username of usernameVariants) {
    const { data: userByUsername } = await supabase
      .from('users')
      .select('id')
      .eq('username', username)
      .maybeSingle();

    if (userByUsername) {
      userId = userByUsername.id;
      console.log(`✅ Found user by username: ${username}`);
      break;
    }
  }

  if (!userId) {
    // Try display_name
    const { data: userByDisplayName } = await supabase
      .from('users')
      .select('id')
      .ilike('display_name', '%emma%thompson%')
      .limit(1)
      .maybeSingle();

    if (userByDisplayName) {
      userId = userByDisplayName.id;
      console.log('✅ Found user by display_name');
    }
  }

  if (!userId) {
    console.log('⚠️ User not found by username/display_name, searching all recipes with title...');
  }

  // Query recipes with title containing "grilled lamb chops"
  // Try without user filter first to see what we get
  let query = supabase
    .from('recipes')
    .select(`
      id,
      title,
      description,
      image_url,
      prep_time,
      cook_time,
      servings,
      difficulty,
      style,
      dietary_tags,
      custom_tags,
      user_id,
      users (
        username,
        display_name,
        avatar_url
      )
    `)
    .ilike('title', '%lamb chops%')
    .eq('is_public', true);

  console.log(`🔍 Searching recipes${userId ? ` for user ${userId}` : ' (all users)'}...`);

  const { data, error } = await query.limit(10);

  if (error) {
    console.error('❌ Query error:', error);
  } else if (data) {
    console.log(`📋 Found ${data.length} recipe(s) with "lamb chops" in title:`);
    data.forEach((r: any, i: number) => {
      const user = Array.isArray(r.users) ? r.users[0] : r.users;
      console.log(`  ${i + 1}. "${r.title}" by ${user?.display_name || user?.username || 'unknown'}`);
    });
  }

  if (error) {
    console.error('❌ Error fetching recipe:', error.message);
    return null;
  }

  if (!data || data.length === 0) {
    console.error('❌ No recipes found matching "lamb chops"');
    return null;
  }

  // Find recipe by Emma Thompson (check display_name or username in the users join)
  let recipe = data.find((r: any) => {
    const user = Array.isArray(r.users) ? r.users[0] : r.users;
    const displayName = (user?.display_name || '').toLowerCase();
    const username = (user?.username || '').toLowerCase();
    return displayName.includes('emma') && displayName.includes('thompson') ||
           username.includes('emma') && username.includes('thompson');
  });

  // If not found, use the first one
  if (!recipe) {
    console.log('⚠️ No recipe found by Emma Thompson, using first result');
    recipe = data[0];
  } else {
    console.log('✅ Found recipe by Emma Thompson');
  }

  const data_single = recipe;

  const user = Array.isArray(data_single.users) ? data_single.users[0] : data_single.users;
  const likesResult = await supabase
    .from('likes')
    .select('id', { count: 'exact', head: true })
    .eq('recipe_id', data_single.id);

  return {
    id: data_single.id,
    title: data_single.title,
    description: data_single.description,
    image_url: data_single.image_url,
    prep_time: data_single.prep_time,
    cook_time: data_single.cook_time,
    servings: data_single.servings,
    difficulty: data_single.difficulty,
    style: data_single.style,
    dietary_tags: data_single.dietary_tags || [],
    custom_tags: data_single.custom_tags || [],
    author_username: user?.username || 'unknown',
    author_display_name: user?.display_name || user?.username || 'Unknown',
    author_avatar_url: user?.avatar_url || null,
    likes_count: likesResult.count || 0,
  };
}

/**
 * Format like count for display
 */
function formatLikeCount(count: number): string {
  if (count >= 1000000) {
    return `${(count / 1000000).toFixed(1)}M`;
  }
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1)}K`;
  }
  return count.toString();
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return text.replace(/[&<>"']/g, (m) => map[m]);
}

/**
 * Generate HTML template for recipe card
 */
function generateHTML(recipe: RecipeData): string {
  const totalTime = (recipe.prep_time || 0) + (recipe.cook_time || 0);
  const authorName = recipe.author_display_name || recipe.author_username;
  const imageUrl = recipe.image_url || '';

  // Recipe tokens
  const tokens = {
    color: {
      primary: '#004D0A',
      text: '#2F3131',
      subtext: '#6C6F70',
      surface: '#FFFFFF',
      surfaceMuted: '#F9F5EC',
    },
    radius: {
      lg: 16,
    },
    spacing: {
      md: 12,
    },
    shadow: {
      card: '0 2px 12px rgba(0, 0, 0, 0.08)',
    },
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Recipe Card</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&display=swap" rel="stylesheet">
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: ${tokens.color.surface};
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      padding: 0;
      margin: 0;
    }

    .recipe-card {
      width: 800px;
      background: ${tokens.color.surface};
      border-radius: ${tokens.radius.lg * 2}px;
      box-shadow: ${tokens.shadow.card};
      overflow: hidden;
    }

    .hero-image-container {
      width: 100%;
      position: relative;
      aspect-ratio: 1 / 1;
      background: ${tokens.color.surfaceMuted};
      overflow: hidden;
    }

    .hero-image {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .hero-placeholder {
      position: absolute;
      top: 0;
      left: 0;
    }

    .author-overlay {
      position: absolute;
      top: 24px;
      left: 24px;
      background: rgba(255, 255, 255, 0.65);
      backdrop-filter: blur(10px);
      padding: 12px 28px;
      border-radius: 40px;
      font-size: 26px;
      font-weight: 500;
      color: ${tokens.color.text};
      box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
    }

    .content {
      padding: ${tokens.spacing.md * 2}px;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .title {
      font-size: 40px;
      line-height: 52px;
      font-weight: 700;
      color: ${tokens.color.text};
      letter-spacing: 0.2px;
      text-transform: lowercase;
    }

    .metadata-row {
      display: flex;
      flex-direction: row;
      align-items: center;
      gap: 24px;
      flex-wrap: wrap;
    }

    .metadata-left {
      display: flex;
      flex-direction: row;
      align-items: center;
      gap: 16px;
      flex-shrink: 0;
    }

    .metadata-item {
      display: flex;
      flex-direction: row;
      align-items: center;
      gap: 12px;
      font-size: 28px;
      color: ${tokens.color.subtext};
    }

    .metadata-icon {
      width: 40px;
      height: 40px;
      display: inline-block;
    }

    .metadata-right {
      display: flex;
      flex-direction: row;
      align-items: center;
      gap: 16px;
      flex-shrink: 0;
      margin-left: auto;
    }

    .action-icon {
      width: 24px;
      height: 24px;
      display: inline-block;
    }

    .like-count {
      font-size: 28px;
      color: ${tokens.color.subtext};
    }

    .tags-row {
      display: flex;
      flex-direction: row;
      align-items: center;
      gap: 8px;
      margin-top: 8px;
      flex-wrap: wrap;
    }

    .tag {
      background: rgba(168, 197, 168, 0.15);
      padding: 8px 20px;
      border-radius: 24px;
      font-size: 22px;
      line-height: 32px;
      font-weight: 500;
      color: #1A1A1A;
    }
  </style>
</head>
<body>
  <div class="recipe-card">
    <div class="hero-image-container">
      ${imageUrl ? `<img src="${imageUrl}" alt="${escapeHtml(recipe.title)}" class="hero-image" />` : ''}
      <div class="hero-placeholder" style="display: ${imageUrl ? 'none' : 'flex'}; width: 100%; height: 100%; align-items: center; justify-content: center; font-size: 96px; background: ${tokens.color.surfaceMuted};">
        🍽️
      </div>
      <div class="author-overlay">${escapeHtml(authorName)}</div>
    </div>
    <div class="content">
      <div class="title">${escapeHtml(recipe.title.toLowerCase())}</div>
      <div class="metadata-row">
        <div class="metadata-left">
          ${totalTime > 0 ? `
          <div class="metadata-item">
            <svg class="metadata-icon" viewBox="0 0 512 512" fill="none" stroke="${tokens.color.subtext}" stroke-width="32" stroke-linecap="round" stroke-linejoin="round">
              <path d="M256 64C150 64 64 150 64 256s86 192 192 192 192-86 192-192S362 64 256 64z" stroke-miterlimit="10"/>
              <path d="M256 128v144h96" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span>${totalTime}m</span>
          </div>
          ` : ''}
          ${recipe.servings ? `
          <div class="metadata-item">
            <svg class="metadata-icon" viewBox="0 0 512 512" fill="none" stroke="${tokens.color.subtext}" stroke-width="32" stroke-linecap="round" stroke-linejoin="round">
              <path d="M57.49 47.74l368.43 368.43a37.28 37.28 0 010 52.72h0a37.29 37.29 0 01-52.72 0l-90-91.55a32 32 0 01-9.2-22.43v-5.53a32 32 0 00-9.52-22.78l-11.62-10.73a32 32 0 00-29.8-7.44h0a48.53 48.53 0 01-46.56-12.63l-85.43-85.44C40.39 159.68 21.74 83.15 57.49 47.74z" stroke-linejoin="round"/>
              <path d="M400 32l-77.25 77.25A64 64 0 00304 154.51v14.86a16 16 0 01-4.69 11.32L288 192M320 224l11.31-11.31a16 16 0 0111.32-4.69h14.86a64 64 0 0045.26-18.75L480 112M440 72l-80 80M200 368l-99.72 100.28a40 40 0 01-56.56 0h0a40 40 0 010-56.56L128 328" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span>${recipe.servings}</span>
          </div>
          ` : ''}
          ${recipe.likes_count > 0 ? `
          <div class="metadata-item">
            <svg class="metadata-icon" viewBox="0 0 512 512" fill="${tokens.color.primary}" stroke="none">
              <path d="M352.92 80C288 80 256 144 256 144s-32-64-96.92-64c-52.76 0-94.54 44.14-95.08 96.81-1.1 109.33 86.73 187.08 183 252.42a16 16 0 0 0 18 0c96.26-65.34 184.1-143.09 183-252.42-.54-52.67-42.32-96.81-95.08-96.81z"/>
            </svg>
            <span class="like-count">${formatLikeCount(recipe.likes_count)}</span>
          </div>
          ` : ''}
        </div>
      </div>
      ${recipe.custom_tags && recipe.custom_tags.length > 0 ? `
      <div class="tags-row">
        ${recipe.custom_tags.slice(0, 2).map(tag => `<div class="tag">${escapeHtml(tag)}</div>`).join('')}
        ${recipe.custom_tags.length > 2 ? `<div class="tag">+${recipe.custom_tags.length - 2}</div>` : ''}
      </div>
      ` : ''}
    </div>
  </div>
</body>
</html>`;
}

/**
 * Generate PNG image using Puppeteer
 */
async function generateImage(recipe: RecipeData): Promise<void> {
  console.log('🎨 Generating high-resolution PNG...');

  const html = generateHTML(recipe);
  const outputPath = path.resolve(__dirname, '../assets/recipe-card-paywall.png');

  // Ensure assets directory exists
  const assetsDir = path.dirname(outputPath);
  if (!fs.existsSync(assetsDir)) {
    fs.mkdirSync(assetsDir, { recursive: true });
  }

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();

    // Set high DPI viewport (2x scale for retina quality, 200% bigger)
    // Card is 800px wide, so we need at least 1600px for 2x scale
    await page.setViewport({
      width: 1600, // Base width (2x bigger)
      height: 2000, // Base height (2x bigger)
      deviceScaleFactor: 2, // 2x for high DPI (results in 3200x4000px)
    });

    // Set content
    await page.setContent(html, {
      waitUntil: 'networkidle0', // Wait for images to load
    });

    // Wait a bit more for any lazy-loaded images
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Get the recipe card element and screenshot only that
    const cardElement = await page.$('.recipe-card');
    if (!cardElement) {
      throw new Error('Could not find recipe card element');
    }

    // Take screenshot of just the card element
    await cardElement.screenshot({
      path: outputPath,
      type: 'png',
    });

    console.log(`✅ Image saved to: ${outputPath}`);
  } finally {
    await browser.close();
  }
}

/**
 * Main function
 */
async function main() {
  try {
    const recipe = await fetchRecipe();

    if (!recipe) {
      console.error('❌ Could not find recipe');
      process.exit(1);
    }

    console.log(`✅ Found recipe: "${recipe.title}" by ${recipe.author_display_name || recipe.author_username}`);
    console.log(`   Time: ${(recipe.prep_time || 0) + (recipe.cook_time || 0)}m | Servings: ${recipe.servings || 'N/A'} | Likes: ${recipe.likes_count}`);

    await generateImage(recipe);

    console.log('✨ Done!');
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

main();

