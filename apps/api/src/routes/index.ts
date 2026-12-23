import { Router, type IRouter } from "express";
import cartRouter from "./cart";
import categoriesRouter from "./categories";
import healthRouter from "./health";
import productsRouter from "./products";

const router: IRouter = Router();

router.use(healthRouter);
router.use(productsRouter);
router.use(categoriesRouter);
router.use(cartRouter);

export default router;
