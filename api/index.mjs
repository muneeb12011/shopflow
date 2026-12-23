// Vercel function for every /api/* route. The bundle is produced by
// `pnpm --filter @shopflow/api build` during the Vercel build.
import app from "../apps/api/dist/app.mjs";

export default app;
