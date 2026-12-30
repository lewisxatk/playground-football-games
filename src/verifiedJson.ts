/** Verify a JSON asset against the byte length and SHA-256 recorded in its manifest. */
export async function verifiedJsonBytes(response:Response,expectedBytes:number,expectedSha256:string,label:string):Promise<unknown>{
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength!==expectedBytes)throw new Error(label+" has an unexpected file size.");
  if(!globalThis.crypto?.subtle)throw new Error("This browser cannot verify the football data integrity. Please use an up-to-date browser.");
  const digest=await globalThis.crypto.subtle.digest("SHA-256",bytes);
  const actual=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("");
  if(actual!==expectedSha256)throw new Error(label+" failed its SHA-256 integrity check.");
  return JSON.parse(new TextDecoder().decode(bytes));
}
