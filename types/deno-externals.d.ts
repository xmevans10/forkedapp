declare module 'https://deno.land/std@0.200.0/http/server.ts' {
  export type ServeHandler = (request: Request) => Response | Promise<Response>;
  export interface ServeInit {
    signal?: AbortSignal;
    onListen?: (params: { hostname: string; port: number }) => void;
  }
  export function serve(handler: ServeHandler, options?: ServeInit): void;
}

declare module 'https://esm.sh/@supabase/supabase-js@2.39.0' {
  export * from '@supabase/supabase-js';
}

declare module 'https://esm.sh/@google/generative-ai@0.24.1' {
  export * from '@google/generative-ai';
}
