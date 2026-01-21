interface DenoEnv {
  get(key: string): string | undefined;
}

type DenoRequestHandler = (request: Request) => Response | Promise<Response>;

interface DenoGlobal {
  env: DenoEnv;
  serve: (handler: DenoRequestHandler) => unknown;
}

declare var Deno: DenoGlobal;
