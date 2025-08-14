import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import { createServer as createHttpsServer } from 'https';
import { readFileSync, readFile } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

// 获取当前文件的目录
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 存储房间信息
const rooms = new Map();

// 存储客户端连接
const clients = new Map();

// 尝试读取 SSL 证书文件
let httpsServer = null;
try {
  const keyPath = join(__dirname, 'localhost-key.pem');
  const certPath = join(__dirname, 'localhost-cert.pem');
  
  const privateKey = readFileSync(keyPath);
  const certificate = readFileSync(certPath);
  
  const credentials = { key: privateKey, cert: certificate };
  
  // 创建 HTTPS 服务器
  httpsServer = createHttpsServer(credentials, (req, res) => {
    if (req.url === '/') {
      readFile(join(__dirname, 'index.html'), (err, data) => {
        if (err) {
          res.writeHead(500);
          res.end('Server Error');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(data);
      });
    } else {
      res.writeHead(404);
      res.end('Not Found');
    }
  });
  
  console.log('HTTPS 服务器已启用');
} catch (error) {
  console.log('未找到 SSL 证书文件，仅启用 HTTP 服务器');
}

// 创建 HTTP 服务器
const server = createServer((req, res) => {
  if (req.url === '/') {
    readFile(join(__dirname, 'index.html'), (err, data) => {
      if (err) {
        res.writeHead(500);
        res.end('Server Error');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(data);
    });
  } else {
    res.writeHead(404);
    res.end('Not Found');
  }
});

// 创建 WebSocket 服务器
const wss = new WebSocketServer({ server });

// 创建 HTTPS WebSocket 服务器
let wssSecure = null;
if (httpsServer) {
  wssSecure = new WebSocketServer({ server: httpsServer });
}

// WebSocket 连接处理函数
function handleWebSocketConnection(ws) {
  console.log('新的客户端连接');
  
  let clientId = null;
  let currentRoom = null;

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      
      switch (data.type) {
        case 'join':
          clientId = data.userId;
          currentRoom = data.roomId;
          
          // 将客户端添加到房间
          if (!rooms.has(currentRoom)) {
            rooms.set(currentRoom, new Set());
          }
          rooms.get(currentRoom).add(clientId);
          clients.set(clientId, ws);
          
          console.log(`用户 ${clientId} 加入房间 ${currentRoom}`);
          
          // 通知房间内的其他用户
          broadcastToRoom(currentRoom, {
            type: 'user-joined',
            userId: clientId,
            message: `用户 ${clientId} 加入房间`
          }, clientId);
          
          // 如果房间内有其他用户，通知新用户
          const roomUsers = rooms.get(currentRoom);
          if (roomUsers.size > 1) {
            const otherUsers = Array.from(roomUsers).filter(id => id !== clientId);
            ws.send(JSON.stringify({
              type: 'room-users',
              users: otherUsers
            }));
          }
          break;
          
        case 'offer':
          // 转发 offer 给目标用户
          forwardToUser(data.targetUserId, {
            type: 'offer',
            from: clientId,
            offer: data.offer
          });
          break;
          
        case 'answer':
          // 转发 answer 给目标用户
          forwardToUser(data.targetUserId, {
            type: 'answer',
            from: clientId,
            answer: data.answer
          });
          break;
          
        case 'ice-candidate':
          // 转发 ICE 候选给目标用户
          forwardToUser(data.targetUserId, {
            type: 'ice-candidate',
            from: clientId,
            candidate: data.candidate
          });
          break;
          
        case 'leave':
          leaveRoom();
          break;
          
        case 'get-users':
          // 返回房间内的用户列表
          if (currentRoom && rooms.has(currentRoom)) {
            const roomUsers = Array.from(rooms.get(currentRoom)).filter(id => id !== clientId);
            ws.send(JSON.stringify({
              type: 'room-users',
              users: roomUsers
            }));
          }
          break;
      }
    } catch (error) {
      console.error('处理消息时出错:', error);
    }
  });

  ws.on('close', () => {
    console.log(`客户端 ${clientId} 断开连接`);
    leaveRoom();
  });

  function leaveRoom() {
    if (clientId && currentRoom) {
      const room = rooms.get(currentRoom);
      if (room) {
        room.delete(clientId);
        if (room.size === 0) {
          rooms.delete(currentRoom);
        } else {
          // 通知房间内的其他用户
          broadcastToRoom(currentRoom, {
            type: 'user-left',
            userId: clientId,
            message: `用户 ${clientId} 离开房间`
          }, clientId);
        }
      }
      clients.delete(clientId);
    }
  }
}

// 为 HTTP WebSocket 服务器设置连接处理
wss.on('connection', handleWebSocketConnection);

// 为 HTTPS WebSocket 服务器设置连接处理
if (wssSecure) {
  wssSecure.on('connection', handleWebSocketConnection);
}

// 向房间内所有用户广播消息
function broadcastToRoom(roomId, message, excludeUserId = null) {
  const room = rooms.get(roomId);
  if (room) {
    room.forEach(userId => {
      if (userId !== excludeUserId) {
        const clientWs = clients.get(userId);
        if (clientWs && clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(JSON.stringify(message));
        }
      }
    });
  }
}

// 向特定用户转发消息
function forwardToUser(targetUserId, message) {
  const targetWs = clients.get(targetUserId);
  if (targetWs && targetWs.readyState === WebSocket.OPEN) {
    targetWs.send(JSON.stringify(message));
  }
}

// 启动服务器
const PORT = process.env.PORT || 9000;
const HTTPS_PORT = process.env.HTTPS_PORT || 9443;

// 启动 HTTP 服务器
server.listen(PORT, () => {
  console.log(`HTTP 信令服务器启动在端口 ${PORT}`);
  console.log(`WebSocket 服务器: ws://localhost:${PORT}`);
});

// 启动 HTTPS 服务器（如果可用）
if (httpsServer) {
  httpsServer.listen(HTTPS_PORT, () => {
    console.log(`HTTPS 信令服务器启动在端口 ${HTTPS_PORT}`);
    console.log(`Secure WebSocket 服务器: wss://localhost:${HTTPS_PORT}`);
  });
}