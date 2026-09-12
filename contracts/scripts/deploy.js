const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying ElectionFactory with account:", deployer.address);

  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("Account balance:", hre.ethers.formatEther(balance), "ETH");

  const ElectionFactory = await hre.ethers.getContractFactory("ElectionFactory");
  const factory = await ElectionFactory.deploy(deployer.address);
  await factory.waitForDeployment();

  const factoryAddress = await factory.getAddress();
  console.log("✅ ElectionFactory deployed to:", factoryAddress);

  // Wait a few confirmations before verifying on public networks
  if (hre.network.name !== "hardhat" && hre.network.name !== "localhost") {
    console.log("Waiting for 5 confirmations before verification...");
    await factory.deploymentTransaction().wait(5);

    try {
      await hre.run("verify:verify", {
        address: factoryAddress,
        constructorArguments: [deployer.address],
      });
      console.log("✅ Contract verified on Etherscan");
    } catch (err) {
      console.log("Verification failed (may already be verified):", err.message);
    }
  }

  console.log("\n📋 Save this to backend/.env and frontend/.env.local:");
  console.log(`FACTORY_CONTRACT_ADDRESS=${factoryAddress}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
