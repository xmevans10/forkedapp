/**
 * Gemini API Integration
 * Uses Google's Gemini for both text generation and image generation
 * 
 * 🚨 SECURITY: Never log geminiApiKey or include it in telemetry
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import Constants from 'expo-constants';
import { GEMINI_MODELS } from '@constants/config';

// Get API key from Expo constants (build-time environment variables)
const geminiApiKey = Constants.expoConfig?.extra?.GEMINI_API_KEY;

if (!geminiApiKey) {
  throw new Error(
    'GEMINI_API_KEY is not configured. Provide it via environment variable before starting the app.'
  );
}

// Initialize Gemini client
const genAI = new GoogleGenerativeAI(geminiApiKey);

// Get models for different tasks with fallbacks
// Text generation: Primary and fallback models (cheapest first)
const textModelPrimary = genAI.getGenerativeModel({ model: GEMINI_MODELS.TEXT_PRIMARY });
const textModelFallback1 = genAI.getGenerativeModel({ model: GEMINI_MODELS.TEXT_FALLBACK_1 });
const textModelFallback2 = genAI.getGenerativeModel({ model: GEMINI_MODELS.TEXT_FALLBACK_2 });

// Image generation: Primary and fallback models
const imageModelPrimary = genAI.getGenerativeModel({ model: GEMINI_MODELS.IMAGE_PRIMARY });
const imageModelFallback = genAI.getGenerativeModel({ model: GEMINI_MODELS.IMAGE_FALLBACK });

export { 
  textModelPrimary as geminiTextModel, 
  textModelFallback1, 
  textModelFallback2,
  imageModelPrimary as geminiImageModel,
  imageModelFallback 
};
export default genAI;
