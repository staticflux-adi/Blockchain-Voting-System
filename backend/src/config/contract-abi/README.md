# Contract ABIs

Populate `ElectionFactory.json` and `Election.json` in this folder with the
compiled ABI arrays from `contracts/artifacts/contracts/*.sol/*.json` after
running `npx hardhat compile`. A `postcompile` npm script (see contracts/package.json)
can automate copying these over in CI:

```bash
cp contracts/artifacts/contracts/ElectionFactory.sol/ElectionFactory.json \
   backend/src/config/contract-abi/ElectionFactory.json
cp contracts/artifacts/contracts/Election.sol/Election.json \
   backend/src/config/contract-abi/Election.json
```
