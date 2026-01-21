import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const DIAGNOSTICS_TOKEN = Deno.env.get("DIAGNOSTICS_TOKEN");

interface EnvStatusResponse {
  supabaseUrl: string;
  projectRef: string | null;
  secrets: {
    gemini: boolean;
    flux: boolean;
    googleVision: boolean;
    serviceRole: boolean;
  };
  timestamp: string;
}

function getProjectRef(url: string): string | null {
  try {
    const ref = url.split("://")[1]?.split(".")[0];
    return ref ?? null;
  } catch (_error) {
    return null;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const providedToken = req.headers.get("X-Diagnostics-Token");
  if (!DIAGNOSTICS_TOKEN || providedToken !== DIAGNOSTICS_TOKEN) {
    return new Response("Unauthorized", { status: 401 });
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return new Response("Unauthorized", { status: 401 });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const payload: EnvStatusResponse = {
    supabaseUrl: SUPABASE_URL,
    projectRef: getProjectRef(SUPABASE_URL),
    secrets: {
      gemini: Boolean(Deno.env.get("GEMINI_API_KEY")),
      flux: Boolean(Deno.env.get("BFL_API_KEY")),
      googleVision: Boolean(Deno.env.get("GOOGLE_CLOUD_VISION_API_KEY")),
      serviceRole: Boolean(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")),
    },
    timestamp: new Date().toISOString(),
  };

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
