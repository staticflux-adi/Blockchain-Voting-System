const { NFTStorage, File } = require("nft.storage");

const client = new NFTStorage({ token: process.env.NFT_STORAGE_API_KEY });

/// Uploads a file buffer to IPFS and returns an ipfs:// URI (CID-based).
/// Used for candidate photos and election metadata manifests.
async function uploadToIpfs(buffer, filename) {
  const file = new File([buffer], filename);
  const cid = await client.storeBlob(file);
  return `ipfs://${cid}`;
}

/// Uploads a JSON manifest (e.g. { title, description, candidates: [...] })
/// so the full election metadata has a single immutable, content-addressed hash.
async function uploadJsonToIpfs(jsonObject) {
  const blob = new Blob([JSON.stringify(jsonObject)], { type: "application/json" });
  const cid = await client.storeBlob(blob);
  return `ipfs://${cid}`;
}

module.exports = { uploadToIpfs, uploadJsonToIpfs };
