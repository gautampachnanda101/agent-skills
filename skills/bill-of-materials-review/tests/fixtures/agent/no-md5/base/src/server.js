// The server. It serves the API with express and pushes order updates to the browser over a WebSocket.
import express from 'express';
import { WebSocketServer } from 'ws';
import colors from 'colors';
import { newSession, fingerprint } from './session.js';
import { signToken } from './token.js';
const app = express();
const sockets = new WebSocketServer({ port: 8081 });
app.post('/login', (req, res) => { const id = newSession(); res.json({ id, fingerprint: fingerprint(req.headers['user-agent'] ?? ''), token: signToken({ id }) }); });
app.listen(8080, () => console.log(colors.green('listening')));
sockets.on('connection', socket => socket.send('hello'));
