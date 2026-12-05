import argon2 from "argon2";
import { prisma } from "@/lib/db/prisma";
import {
  authenticateCustomerWithStore,
  authenticateStaffWithStore,
  authenticateUnifiedWithStore,
  type CredentialStore,
} from "./credential-policy";

const credentialUserSelect = {
  id: true,
  phone: true,
  username: true,
  fullName: true,
  passwordHash: true,
  branchId: true,
  isActive: true,
  mustChangePassword: true,
  role: { select: { code: true } },
} as const;

const prismaCredentialStore: CredentialStore = {
  findByPhone: (phone) =>
    prisma.user.findUnique({
      where: { phone },
      select: credentialUserSelect,
    }),
  findByUsername: (username) =>
    prisma.user.findUnique({
      where: { username },
      select: credentialUserSelect,
    }),
};

function verifyPassword(passwordHash: string, password: string) {
  return argon2.verify(passwordHash, password);
}

export function authenticateCustomer(phone: string, password: string) {
  return authenticateCustomerWithStore(
    prismaCredentialStore,
    verifyPassword,
    phone,
    password
  );
}

export function authenticateStaff(username: string, password: string) {
  return authenticateStaffWithStore(
    prismaCredentialStore,
    verifyPassword,
    username,
    password
  );
}

export function authenticateUnified(identifier: string, password: string) {
  return authenticateUnifiedWithStore(
    prismaCredentialStore,
    verifyPassword,
    identifier,
    password
  );
}
