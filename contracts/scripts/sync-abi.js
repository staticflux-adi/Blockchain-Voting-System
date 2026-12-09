/**
 * Copies the compiled ABIs into the backend and frontend.
 *
 * Hardhat artifacts are objects ({ abi, bytecode, ... }) but ethers.Contract needs the
 * plain ABI array, so this extracts `.abi` instead of copying the artifact verbatim.
 *
 * Usage (from contracts/):  npx hardhat compile && node scripts/sync-abi.js
 */
const fs = require("fs");
const path = require("path");

const CONTRACTS = ["ElectionFactory", "Election"];
const TARGET_DIRS = [
  path.resolve(__dirname, "../../backend/src/config/contract-abi"),
  path.resolve(__dirname, "../../frontend/src/lib/abi"),
];

function main() {
  for (const name of CONTRACTS) {
    const artifactPath = path.resolve(__dirname, `../artifacts/contracts/${name}.sol/${name}.json`);
    if (!fs.existsSync(artifactPath)) {
      throw new Error(`Artifact not found: ${artifactPath}. Run "npx hardhat compile" first.`);
    }
    const { abi } = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
    if (!Array.isArray(abi)) throw new Error(`Artifact for ${name} has no abi array`);

    for (const dir of TARGET_DIRS) {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `${name}.json`), JSON.stringify(abi, null, 2) + "\n");
      console.log(`✅ ${name} -> ${path.relative(process.cwd(), path.join(dir, `${name}.json`))}`);
    }
  }
}

main();
