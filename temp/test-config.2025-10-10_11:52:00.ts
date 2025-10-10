// Test file to verify environment configuration
import { SUPABASE_URL, SUPABASE_ANON_KEY, OPENAI_API_KEY, APP_NAME } from '../constants';

console.log('Config Test:');
console.log('SUPABASE_URL:', SUPABASE_URL ? '✓ Set' : '✗ Not set');
console.log('SUPABASE_ANON_KEY:', SUPABASE_ANON_KEY ? '✓ Set' : '✗ Not set');
console.log('OPENAI_API_KEY:', OPENAI_API_KEY ? '✓ Set' : '✗ Not set');
console.log('APP_NAME:', APP_NAME);

