// Solo para pruebas, con `electron -r`: NOUS ve PostgreSQL caído sin que se toque el servicio real.
const net = require('node:net');

const connect = net.Socket.prototype.connect;
const sockets = new Set();
let down = process.env['NOUS_TEST_PG_DOWN'] === '1';

globalThis.nousPgOutage = (value) => {
  down = value;
  if (down) for (const socket of sockets) socket.destroy();
};

net.Socket.prototype.connect = function (...args) {
  const target = Array.isArray(args[0]) ? args[0][0] : args[0];
  if (Number(target?.port ?? target) !== 5432) return connect.apply(this, args);
  if (down) {
    const refused = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:5432'), { code: 'ECONNREFUSED' });
    process.nextTick(() => this.destroy(refused));
    return this;
  }
  sockets.add(this);
  this.once('close', () => sockets.delete(this));
  return connect.apply(this, args);
};
