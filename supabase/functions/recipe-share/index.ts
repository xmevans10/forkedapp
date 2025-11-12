/**
 * Recipe Share Handler
 * Serves HTML pages with Open Graph meta tags for recipe sharing
 * Enables rich link previews in iMessage and other social platforms
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    // Extract recipe ID from URL path
    const url = new URL(req.url);
    const pathParts = url.pathname.split('/').filter(Boolean);
    
    // Handle different URL patterns:
    // - /functions/v1/recipe-share/{recipeId} (Supabase Edge Function direct)
    // - /recipe-share/{recipeId} (via proxy)
    // - /recipe/{recipeId} (via proxy)
    let recipeId: string | null = null;
    
    // Look for 'recipe' in path and get the next segment
    const recipeIndex = pathParts.findIndex(part => part === 'recipe');
    if (recipeIndex >= 0 && pathParts.length > recipeIndex + 1) {
      recipeId = pathParts[recipeIndex + 1];
    } else {
      // Fallback: look for 'recipe-share' and get the next segment
      const recipeShareIndex = pathParts.findIndex(part => part === 'recipe-share');
      if (recipeShareIndex >= 0 && pathParts.length > recipeShareIndex + 1) {
        recipeId = pathParts[recipeShareIndex + 1];
      } else {
        // Last resort: use the last segment (assuming it's the recipe ID)
        recipeId = pathParts[pathParts.length - 1] || null;
      }
    }

    // Also check query parameter as fallback
    if (!recipeId) {
      recipeId = url.searchParams.get('id');
    }

    if (!recipeId) {
      return new Response('Recipe ID not found', { 
        status: 400,
        headers: { ...CORS_HEADERS, 'Content-Type': 'text/plain' },
      });
    }

    // Initialize Supabase client
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Fetch recipe with user profile data
    const { data: recipe, error: recipeError } = await supabase
      .from('recipes')
      .select(`
        id,
        title,
        description,
        caption,
        image_url,
        style,
        difficulty,
        dietary_tags,
        prep_time,
        cook_time,
        servings,
        is_public,
        created_at,
        users!inner (
          username,
          display_name,
          avatar_url
        )
      `)
      .eq('id', recipeId)
      .eq('is_public', true)
      .single();

    if (recipeError || !recipe) {
      return new Response('Recipe not found', { 
        status: 404,
        headers: { ...CORS_HEADERS, 'Content-Type': 'text/plain' },
      });
    }

    // Extract user data
    const user = recipe.users as any;
    const authorName = user?.display_name || user?.username || 'Forked Bot';
    const authorUsername = user?.username || 'forkedbot';
    const authorAvatar = user?.avatar_url || null;

    // Prepare recipe data
    const title = recipe.title || 'Untitled Recipe';
    const description = recipe.caption || recipe.description || 'Check out this delicious recipe on Forked!';
    const imageUrl = recipe.image_url || null;
    const totalTime = (recipe.prep_time || 0) + (recipe.cook_time || 0);
    const servings = recipe.servings || null;
    const difficulty = recipe.difficulty || null;
    const style = recipe.style || null;

    // Build share URL
    const shareUrl = `https://forked.app/recipe/${recipeId}`;
    const deepLinkUrl = `forked://recipe/${recipeId}`;

    // Generate HTML with Open Graph meta tags
    const html = generateHTML({
      title,
      description,
      imageUrl,
      shareUrl,
      deepLinkUrl,
      authorName,
      authorUsername,
      authorAvatar,
      totalTime,
      servings,
      difficulty,
      style,
    });

    return new Response(html, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        'Content-Type': 'text/html; charset=utf-8',
      },
    });
  } catch (error) {
    console.error('[Recipe Share] Error:', error);
    return new Response('Internal server error', { 
      status: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'text/plain' },
    });
  }
});

interface GenerateHTMLParams {
  title: string;
  description: string;
  imageUrl: string | null;
  shareUrl: string;
  deepLinkUrl: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string | null;
  totalTime: number;
  servings: number | null;
  difficulty: string | null;
  style: string | null;
}

function generateHTML(params: GenerateHTMLParams): string {
  const {
    title,
    description,
    imageUrl,
    shareUrl,
    deepLinkUrl,
    authorName,
    authorUsername,
    totalTime,
    servings,
    difficulty,
    style,
  } = params;

  // Sanitize text for HTML
  const sanitize = (text: string) => text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

  const safeTitle = sanitize(title);
  const safeDescription = sanitize(description);
  const safeAuthorName = sanitize(authorName);
  const ogImage = imageUrl || 'https://forked.app/assets/icon.png';

  // Build metadata text
  let metadataText = '';
  if (totalTime > 0) {
    metadataText += `${totalTime} min`;
  }
  if (servings) {
    if (metadataText) metadataText += ' • ';
    metadataText += `${servings} servings`;
  }
  if (difficulty) {
    if (metadataText) metadataText += ' • ';
    metadataText += difficulty;
  }
  if (style) {
    if (metadataText) metadataText += ' • ';
    metadataText += style;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeTitle} - Forked</title>
  
  <!-- Open Graph / Facebook -->
  <meta property="og:type" content="website">
  <meta property="og:url" content="${shareUrl}">
  <meta property="og:title" content="${safeTitle}">
  <meta property="og:description" content="${safeDescription}">
  <meta property="og:image" content="${ogImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="Forked">
  
  <!-- Twitter -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:url" content="${shareUrl}">
  <meta name="twitter:title" content="${safeTitle}">
  <meta name="twitter:description" content="${safeDescription}">
  <meta name="twitter:image" content="${ogImage}">
  
  <!-- Additional meta tags -->
  <meta name="description" content="${safeDescription}">
  <meta name="author" content="${safeAuthorName}">
  
  <!-- Apple -->
  <meta name="apple-mobile-web-app-capable" content="yes">
  
  <!-- Deep linking -->
  <meta name="apple-itunes-app" content="app-id=YOUR_APP_ID">
  
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
      background: linear-gradient(135deg, #F9F8F6 0%, #FFFFFF 100%);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      color: #1A1A1A;
    }
    
    .container {
      max-width: 600px;
      width: 100%;
      background: #FFFFFF;
      border-radius: 24px;
      box-shadow: 0 4px 24px rgba(0, 0, 0, 0.1);
      overflow: hidden;
    }
    
    .image-container {
      width: 100%;
      aspect-ratio: 1;
      background: #F5F5F5;
      position: relative;
      overflow: hidden;
    }
    
    .recipe-image {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    
    .image-placeholder {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #E8F5E9 0%, #F1F8E9 100%);
    }
    
    .image-placeholder svg {
      width: 80px;
      height: 80px;
      opacity: 0.3;
    }
    
    .content {
      padding: 24px;
    }
    
    .author {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 16px;
      padding: 12px;
      background: rgba(255, 255, 255, 0.65);
      border-radius: 20px;
      backdrop-filter: blur(10px);
    }
    
    .author-avatar {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: #E8F5E9;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 600;
      color: #1A1A1A;
      font-size: 14px;
    }
    
    .author-name {
      font-weight: 500;
      font-size: 14px;
      color: #1A1A1A;
    }
    
    .recipe-title {
      font-size: 28px;
      font-weight: 700;
      line-height: 1.3;
      margin-bottom: 12px;
      color: #1A1A1A;
      text-transform: lowercase;
    }
    
    .recipe-description {
      font-size: 16px;
      line-height: 1.6;
      color: #666;
      margin-bottom: 20px;
      font-style: italic;
    }
    
    .metadata {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      padding: 16px 0;
      border-top: 1px solid #F0F0F0;
      border-bottom: 1px solid #F0F0F0;
      margin-bottom: 20px;
    }
    
    .metadata-item {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 14px;
      color: #666;
    }
    
    .metadata-item svg {
      width: 18px;
      height: 18px;
      opacity: 0.6;
    }
    
    .cta {
      display: inline-block;
      padding: 14px 28px;
      background: #4ECDC4;
      color: #FFFFFF;
      text-decoration: none;
      border-radius: 12px;
      font-weight: 600;
      font-size: 16px;
      transition: background 0.2s;
      text-align: center;
      width: 100%;
      box-sizing: border-box;
    }
    
    .cta:hover {
      background: #45B8B0;
    }
    
    .footer {
      text-align: center;
      margin-top: 24px;
      padding-top: 24px;
      border-top: 1px solid #F0F0F0;
      color: #999;
      font-size: 14px;
    }
    
    .footer-logo {
      font-weight: 700;
      color: #1A1A1A;
      font-size: 18px;
      margin-bottom: 8px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="image-container">
      ${imageUrl 
        ? `<img src="${imageUrl}" alt="${safeTitle}" class="recipe-image" />`
        : `<div class="image-placeholder">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 2L2 7L12 12L22 7L12 2Z"/>
              <path d="M2 17L12 22L22 17"/>
              <path d="M2 12L12 17L22 12"/>
            </svg>
          </div>`
      }
    </div>
    
    <div class="content">
      <div class="author">
        <div class="author-avatar">${safeAuthorName.charAt(0).toUpperCase()}</div>
        <div class="author-name">${safeAuthorName} (@${authorUsername})</div>
      </div>
      
      <h1 class="recipe-title">${safeTitle}</h1>
      
      ${description ? `<p class="recipe-description">"${safeDescription}"</p>` : ''}
      
      <div class="metadata">
        ${totalTime > 0 ? `
          <div class="metadata-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/>
              <polyline points="12 6 12 12 16 14"/>
            </svg>
            <span>${totalTime}m</span>
          </div>
        ` : ''}
        ${servings ? `
          <div class="metadata-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M3 9v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9"/>
              <path d="M21 9V6a2 2 0 0 0-2-2h-4l-2-2H9L7 4H5a2 2 0 0 0-2 2v3"/>
            </svg>
            <span>${servings} servings</span>
          </div>
        ` : ''}
        ${difficulty ? `
          <div class="metadata-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 2L2 7L12 12L22 7L12 2Z"/>
            </svg>
            <span>${difficulty}</span>
          </div>
        ` : ''}
        ${style ? `
          <div class="metadata-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/>
            </svg>
            <span>${sanitize(style)}</span>
          </div>
        ` : ''}
      </div>
      
      <a href="${deepLinkUrl}" class="cta">Open in Forked App</a>
      
      <div class="footer">
        <div class="footer-logo">forked</div>
        <div>Discover and share amazing recipes</div>
      </div>
    </div>
  </div>
  
  <script>
    // Try deep link, fallback to App Store if needed
    const deepLink = '${deepLinkUrl}';
    const fallbackUrl = 'https://apps.apple.com/app/forked';
    
    // If user clicks anywhere on the page, try to open app
    document.addEventListener('click', function(e) {
      if (e.target.tagName !== 'A') {
        window.location.href = deepLink;
        setTimeout(function() {
          window.location.href = fallbackUrl;
        }, 2000);
      }
    });
  </script>
</body>
</html>`;
}

