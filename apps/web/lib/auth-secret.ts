const DEV_FALLBACK_SECRET = "canary-dev-secret-change-me";

const isProduction = process.env.NODE_ENV === "production";
const envSecret = process.env.NEXTAUTH_SECRET;

if (!envSecret && isProduction) {
  throw new Error("NEXTAUTH_SECRET is required in production");
}

// Keep NextAuth and middleware on the same secret to avoid auth redirect loops.
export const authSecret = envSecret ?? DEV_FALLBACK_SECRET;
