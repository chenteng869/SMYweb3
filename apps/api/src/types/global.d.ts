declare module 'helmet' {
  import { RequestHandler } from 'express';
  function helmet(options?: Record<string, unknown>): RequestHandler;
  export default helmet;
}

declare module 'compression' {
  import { RequestHandler } from 'express';
  function compression(options?: Record<string, unknown>): RequestHandler;
  export default compression;
}

declare module 'cookie-parser' {
  import { RequestHandler } from 'express';
  function cookieParser(
    secret?: string | string[],
    options?: Record<string, unknown>
  ): RequestHandler;
  export default cookieParser;
}
