import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "@shopflow/api-schema";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json(data);
});

export default router;
