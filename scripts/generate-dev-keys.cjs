const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Keys directory at project root
const keysDir = path.join(process.cwd(), 'keys');

function generateDevKeys() {
  // Create keys directory if it doesn't exist
  if (!fs.existsSync(keysDir)) {
    fs.mkdirSync(keysDir, { recursive: true });
  }

  // Generate ECDSA key pair for C2PA signing
  // P-256 curve, same as C2PA spec requirement
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'P-256',
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  fs.writeFileSync(path.join(keysDir, 'signing.key'), privateKey);
  fs.writeFileSync(path.join(keysDir, 'signing.crt'), publicKey);

  console.log('Development signing keys generated in ./keys/');
  console.log('  signing.key - Private key (gitignored)');
  console.log('  signing.crt - Public certificate');
}

generateDevKeys();