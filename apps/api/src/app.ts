import cookieParser from "cookie-parser";
import express, { type ErrorRequestHandler, type Express } from "express";
import router from "./routes";

const app: Express = express();

app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));
app.use(cookieParser());

app.use("/api", router);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Route not found" });
});

const onError: ErrorRequestHandler = (err, req, res, _next) => {
  const status = typeof err?.status === "number" ? err.status : 500;
  if (status >= 500) console.error(req.method, req.path, err);
  res
    .status(status)
    .json({ error: status >= 500 ? "Internal server error" : "Invalid request" });
};
app.use(onError);

export default app;
