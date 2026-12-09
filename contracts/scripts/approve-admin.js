/**
 * Approves a wallet as an election admin on the deployed ElectionFactory.
 * ElectionFactory.createElection is restricted to the factory owner and approved admins.
 *
 * Usage (from contracts/):
 *   FACTORY_ADDRESS=0x... ADMIN_WALLET=0x... npx hardhat run scripts/approve-admin.js --network sepolia
 * Must be run with the factory owner's key (the deployer account).
 */
const hre = require("hardhat");

async function main() {
  const { FACTORY_ADDRESS, ADMIN_WALLET } = process.env;
  if (!hre.ethers.isAddress(FACTORY_ADDRESS || "")) throw new Error("FACTORY_ADDRESS env var must be a valid address");
  if (!hre.ethers.isAddress(ADMIN_WALLET || "")) throw new Error("ADMIN_WALLET env var must be a valid address");

  const factory = await hre.ethers.getContractAt("ElectionFactory", FACTORY_ADDRESS);

  if (await factory.isApprovedAdmin(ADMIN_WALLET)) {
    console.log(`ℹ️  ${ADMIN_WALLET} is already an approved admin. Nothing to do.`);
    return;
  }

  const tx = await factory.approveAdmin(ADMIN_WALLET);
  console.log("Submitted:", tx.hash);
  await tx.wait();
  console.log(`✅ ${ADMIN_WALLET} approved as admin on factory ${FACTORY_ADDRESS}`);
}

main().catch((error) => {
  console.error(error.shortMessage || error.message || error);
  process.exitCode = 1;
});
