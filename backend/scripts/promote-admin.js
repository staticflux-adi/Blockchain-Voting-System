/**
 * Grants the ADMIN role to a wallet in the database.
 *
 * Wallet-signature login creates every new user as VOTER (auth.controller.js), and all
 * admin routes require role ADMIN, so a first admin has to be promoted out-of-band.
 * The wallet does not need to have logged in before: the user row is created if missing.
 *
 * Usage (from backend/):  node scripts/promote-admin.js 0xYourWalletAddress
 *                         node scripts/promote-admin.js you@example.com      (an account created on the sign-up page)
 * Revoke:                 node scripts/promote-admin.js <wallet|email> --revoke
 */
require("dotenv").config();
const { ethers } = require("ethers");
const prisma = require("../src/config/db");

async function main() {
  const [target, flag] = process.argv.slice(2);
  const role = flag === "--revoke" ? "VOTER" : "ADMIN";

  // Email accounts: the person must have signed up first (the script never creates a password-less email user).
  if (target && target.includes("@")) {
    const email = target.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (!existing) throw new Error(`No account with email ${email}. Sign up on the website first, then run this again.`);
    const user = await prisma.user.update({ where: { id: existing.id }, data: { role } });
    await prisma.auditLog.create({
      data: { actorId: user.id, action: role === "ADMIN" ? "ADMIN_PROMOTED_VIA_CLI" : "ADMIN_REVOKED_VIA_CLI", metadata: { email } },
    });
    console.log(`✅ ${email} is now ${user.role}. Sign out and back in to refresh the session.`);
    return;
  }

  if (!target || !ethers.isAddress(target)) {
    throw new Error("Usage: node scripts/promote-admin.js <walletAddress | email> [--revoke]");
  }

  const walletAddress = target.toLowerCase(); // stored lowercased, matching auth.controller.js
  const user = await prisma.user.upsert({
    where: { walletAddress },
    update: { role },
    create: { walletAddress, role },
  });

  await prisma.auditLog.create({
    data: { actorId: user.id, action: role === "ADMIN" ? "ADMIN_PROMOTED_VIA_CLI" : "ADMIN_REVOKED_VIA_CLI", metadata: { walletAddress } },
  });

  console.log(`✅ ${walletAddress} is now ${user.role}`);
}

main()
  .catch((err) => {
    console.error(err.message || err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
