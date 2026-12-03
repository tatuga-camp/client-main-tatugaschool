// Ids for demo records. Pages reject anything that is not a 24-character hex
// string (a Mongo ObjectId) in getServerSideProps, so demo ids look the same.

const HEX = "0123456789abcdef";

/** A random id matching /^[0-9a-f]{24}$/. */
export function newDemoId(): string {
  const bytes = new Uint8Array(12);
  const webCrypto = typeof crypto !== "undefined" ? crypto : undefined;
  if (webCrypto && typeof webCrypto.getRandomValues === "function") {
    webCrypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let id = "";
  for (const byte of bytes) {
    id += HEX[byte >> 4] + HEX[byte & 15];
  }
  return id;
}
