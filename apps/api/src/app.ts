import express from "express";
import cors from "cors";
import helmet from "helmet";
import {env} from "./config/env.js";
import {errorHandler,notFoundHandler} from "./middleware/errors.js";
import {trustedOrigin} from "./middleware/security.js";
import authRoutes from "./routes/auth.js";
import organizationRoutes from "./routes/organizations.js";
import workforceRoutes from "./routes/workforce.js";
import skillIntelligenceRoutes from "./routes/skillIntelligence.js";
import credentialIntelligenceRoutes from "./routes/credentialIntelligence.js";
export function createApp(){
 const app=express();
 app.disable("x-powered-by");
 app.use(helmet());
 app.use(cors({origin:env.WEB_ORIGIN,credentials:true}));
 app.use(express.json({limit:"1mb"}));
 app.use(trustedOrigin);
 app.get("/health",(_req,res)=>res.status(200).json({status:"ok",service:"skillmatrix-api"}));
 app.use("/api/v1/auth",authRoutes);
 app.use("/api/v1/organizations",organizationRoutes);
 app.use("/api/v1/organizations/:organizationId/workforce",workforceRoutes);
 app.use("/api/v1/organizations/:organizationId/workforce",skillIntelligenceRoutes);
 app.use("/api/v1/organizations/:organizationId/workforce",credentialIntelligenceRoutes);
 app.use(notFoundHandler);
 app.use(errorHandler);
 return app;
}