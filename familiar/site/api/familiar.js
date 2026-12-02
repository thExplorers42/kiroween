// Serverless rewrite endpoint for errors the specs do not know about.
// Known errors never reach the LLM: they are rewritten at build time and served from the manifest.
import { createRewriteHandler } from './_familiar/server.mjs';
import manifest from './_familiar/manifest.mjs';

export default createRewriteHandler({ manifest });
