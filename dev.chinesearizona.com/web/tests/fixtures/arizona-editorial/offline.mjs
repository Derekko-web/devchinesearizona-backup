import dns from 'node:dns';
import net from 'node:net';

// The CLI test fails even if a provider call would have swallowed its own error.
const deny = () => process.exit(86);
globalThis.fetch = deny;
net.Socket.prototype.connect = deny;
dns.lookup = deny;
dns.promises.lookup = deny;
