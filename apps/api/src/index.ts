// Local development server. On Vercel, serverless.ts is used instead.
import app from "./app";

const port = Number(process.env.API_PORT ?? 8080);

app.listen(port, (err) => {
  if (err) {
    console.error(`Could not listen on port ${port}`, err);
    process.exit(1);
  }
  console.log(`API ready on http://localhost:${port}/api/healthz`);
});
