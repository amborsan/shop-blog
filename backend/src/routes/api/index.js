import express from "express";
import dbPool from "../../config/db.js";
import { createAuthRepository } from "../../features/auth/auth.repository.js";
import { createAdminRouter } from "../../features/admin/admin.routes.js";
import { createAuthRouter } from "../../features/auth/auth.routes.js";
import { createAuthService } from "../../features/auth/auth.service.js";
import { deriveGuestKey, ownerFromRequest } from "../../features/cart/cart.owner.js";
import { createCartRepository } from "../../features/cart/cart.repository.js";
import { createCartRouter } from "../../features/cart/cart.routes.js";
import { createCartService } from "../../features/cart/cart.service.js";
import { createOrderRepository } from "../../features/orders/order.repository.js";
import { createOrderRouter } from "../../features/orders/order.routes.js";
import { createOrderService } from "../../features/orders/order.service.js";
import { createUserRepository } from "../../middleware/auth.js";
import practiceRoutes from "./practice.routes.js";

export function createApiRouter({
  authRepository,
  userRepository,
  cartService,
  orderService,
  mergeGuestCart,
  deriveGuestKey,
  ownerFromRequest,
  adminRouter,
}) {
  const router = express.Router();
  const authService = createAuthService({ authRepository, userRepository });

  router.use(
    "/auth",
    createAuthRouter({
      authService,
      userRepository,
      mergeGuestCart,
      deriveGuestKey,
    }),
  );
  router.use("/cart", createCartRouter({ cartService, ownerFromRequest }));
  router.use(createOrderRouter({ orderService }));
  if (adminRouter) router.use("/admin", adminRouter);
  router.use(practiceRoutes);

  return router;
}

const userRepository = createUserRepository({ pool: dbPool });
const cartService = createCartService({
  repository: createCartRepository({ pool: dbPool }),
});
const orderService = createOrderService({
  repository: createOrderRepository({ pool: dbPool }),
});
const router = createApiRouter({
  authRepository: createAuthRepository({ pool: dbPool }),
  userRepository,
  cartService,
  orderService,
  mergeGuestCart: cartService.mergeGuestCart,
  deriveGuestKey,
  ownerFromRequest,
  adminRouter: createAdminRouter({ pool: dbPool }),
});

export default router;
