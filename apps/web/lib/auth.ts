import { PrismaClient } from "@canary/db";
import { compare } from "bcryptjs";
import { getServerSession, type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { authSecret } from "./auth-secret";

const prisma = new PrismaClient();
const E2E_BYPASS_AUTH = process.env.E2E_BYPASS_AUTH === "1";

export const authOptions: NextAuthOptions = {
  secret: authSecret,
  debug: process.env.NODE_ENV !== "production",
  session: {
    strategy: "jwt"
  },
  pages: {
    signIn: "/signin"
  },
  providers: [
    CredentialsProvider({
      name: "Email and Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        const email = credentials?.email?.trim().toLowerCase();
        const password = credentials?.password;

        if (!email || !password) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email }
        });

        if (!user?.passwordHash) {
          return null;
        }

        const isMatch = await compare(password, user.passwordHash);
        if (!isMatch) {
          return null;
        }

        return {
          id: user.id,
          email: user.email
        };
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user?.email) {
        token.email = user.email;
      }

      if (user && "id" in user && typeof user.id === "string") {
        token.sub = user.id;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user && token.email && typeof token.email === "string") {
        session.user.email = token.email;
      }

      return session;
    }
  }
};

export async function getAuthenticatedUser() {
  if (E2E_BYPASS_AUTH) {
    return {
      id: "000000000000000000000001",
      email: "e2e@canary.local",
      createdAt: new Date()
    };
  }

  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) {
    return null;
  }

  return prisma.user.findUnique({
    where: { email }
  });
}
