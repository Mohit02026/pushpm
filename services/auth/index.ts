import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import type { RegisterInput, LoginInput } from "./schemas";

const SALT_ROUNDS = 12;

export class AuthError extends Error {}

export async function registerUser(input: RegisterInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw new AuthError("An account with this email already exists");

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
  return prisma.user.create({
    data: { name: input.name, email: input.email, passwordHash },
  });
}

export async function verifyCredentials(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) throw new AuthError("Invalid email or password");

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) throw new AuthError("Invalid email or password");

  return user;
}
