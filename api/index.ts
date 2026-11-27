import type { IncomingMessage, ServerResponse } from 'http';
import type { INestApplication } from '@nestjs/common';
import type { Application } from 'express';
import { createApp } from '../src/create-app';

/**
 * Vercel serverless entrypoint. NestJS's usual `app.listen()` keeps a
 * permanently running HTTP server, which has no meaning in a serverless
 * function invocation model — instead we build the Nest app once per
 * cold start, call `app.init()` (which runs module lifecycle hooks and
 * finalizes route registration without binding a port), and hand every
 * invocation's request/response straight to the underlying Express
 * instance. The cached promise below lets warm invocations within the
 * same function instance reuse the already-initialized app instead of
 * re-running the whole Nest DI bootstrap on every request.
 */
let appPromise: Promise<INestApplication> | null = null;

function getApp(): Promise<INestApplication> {
  if (!appPromise) {
    appPromise = createApp()
      .then(async (app) => {
        await app.init();
        return app;
      })
      .catch((error) => {
        appPromise = null; // allow retry on the next invocation
        throw error;
      });
  }
  return appPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const app = await getApp();
  const expressInstance = app.getHttpAdapter().getInstance() as Application;
  expressInstance(req, res);
}
