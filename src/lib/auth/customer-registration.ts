export interface CustomerRegistrationStore {
  findUserIdByPhone(phone: string): Promise<string | null>;
  findProfileIdByPhone(phone: string): Promise<string | null>;
  createUser(input: {
    phone: string;
    fullName: string;
    passwordHash: string;
    roleId: string;
  }): Promise<{ id: string; phone: string | null; fullName: string }>;
  createProfile(input: {
    userId: string;
    phone: string;
    fullName: string;
    address?: string;
  }): Promise<void>;
}

export interface NewCustomerRegistration {
  phone: string;
  fullName: string;
  passwordHash: string;
  roleId: string;
  address?: string;
}

export class CustomerRegistrationConflict extends Error {
  constructor(readonly reason: "account_exists" | "profile_exists") {
    super(reason);
  }
}

export async function createCustomerRegistration(
  store: CustomerRegistrationStore,
  input: NewCustomerRegistration
) {
  const [existingUserId, existingProfileId] = await Promise.all([
    store.findUserIdByPhone(input.phone),
    store.findProfileIdByPhone(input.phone),
  ]);

  if (existingUserId) {
    throw new CustomerRegistrationConflict("account_exists");
  }
  if (existingProfileId) {
    throw new CustomerRegistrationConflict("profile_exists");
  }

  const user = await store.createUser({
    phone: input.phone,
    fullName: input.fullName,
    passwordHash: input.passwordHash,
    roleId: input.roleId,
  });

  await store.createProfile({
    userId: user.id,
    phone: input.phone,
    fullName: input.fullName,
    address: input.address,
  });

  return user;
}
