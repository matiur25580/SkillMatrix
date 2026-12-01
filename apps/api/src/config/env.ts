import "dotenv/config";
import {z} from "zod";
const envSchema=z.object({
 NODE_ENV:z.enum(["development","test","production"]).default("development"),
 API_PORT:z.coerce.number().int().min(1).max(65535).default(4000),
 WEB_ORIGIN:z.string().url().default("http://localhost:5173"),
 MONGODB_URI:z.string().min(1).default("mongodb://localhost:27017/skillmatrix"),
 LOG_LEVEL:z.enum(["fatal","error","warn","info","debug"]).default("info"),
 JWT_ACCESS_SECRET:z.string().min(32),
 JWT_ISSUER:z.string().min(1).default("skillmatrix-api"),
 JWT_AUDIENCE:z.string().min(1).default("skillmatrix-web"),
 ACCESS_TOKEN_TTL_SECONDS:z.coerce.number().int().min(60).max(3600).default(900),
 REFRESH_TOKEN_TTL_DAYS:z.coerce.number().int().min(1).max(90).default(30),
 BCRYPT_ROUNDS:z.coerce.number().int().min(10).max(14).default(12),
 COOKIE_SECURE:z.enum(["true","false"]).default("false")
});
const parsed=envSchema.safeParse(process.env);
if(!parsed.success) throw new Error(`Invalid environment configuration: ${parsed.error.issues.map(i=>i.path.join(".")).join(", ")}`);
export const env=parsed.data;
export const isProduction=env.NODE_ENV==="production";
