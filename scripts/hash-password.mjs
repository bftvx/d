// Prints the SHA-256 hash for the LG page password, for src/api.js
//   node scripts/hash-password.mjs 1999
//
// The hash is what gets committed; the plain password is not in the repo.
// This is a deterrent, not real security — anyone who can open the page can
// read the bundle. Keep the Pages site itself private if that matters.

import crypto from "node:crypto";

const password = process.argv[2];
if (!password) {
  console.error("Usage: node scripts/hash-password.mjs <password>");
  process.exit(1);
}

console.log(crypto.createHash("sha256").update(password, "utf8").digest("hex"));
