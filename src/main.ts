import './style.css'
import { setupWebRTC } from './ui-controller'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <div class="webrtc-container">
    <h1>WebRTC 测试界面</h1>
    
    <div class="video-section">
      <div class="video-container">
        <h3>本地视频</h3>
        <video id="localVideo" autoplay muted playsinline></video>
        <div class="video-controls">
          <button id="startLocalVideo" class="btn-primary">开启本地视频</button>
          <button id="stopLocalVideo" class="btn-secondary">停止本地视频</button>
        </div>
      </div>
      
      <div class="video-container">
        <h3>远程视频</h3>
        <video id="remoteVideo" autoplay playsinline></video>
        <div class="video-controls">
          <button id="startRemoteVideo" class="btn-primary">连接远程视频</button>
          <button id="stopRemoteVideo" class="btn-secondary">断开远程视频</button>
        </div>
      </div>
    </div>
    
    <div class="connection-section">
      <h3>连接控制</h3>
      <div class="connection-controls">
        <div class="input-group">
          <label for="roomId">房间ID:</label>
          <input type="text" id="roomId" placeholder="输入房间ID" value="room-001">
        </div>
        <div class="input-group">
          <label for="userId">用户ID:</label>
          <input type="text" id="userId" placeholder="输入用户ID" value="user-001">
        </div>
        <button id="createRoom" class="btn-primary">创建房间</button>
        <button id="joinRoom" class="btn-primary">加入房间</button>
        <button id="leaveRoom" class="btn-secondary">离开房间</button>
      </div>
    </div>
    
    <div class="status-section">
      <h3>连接状态</h3>
      <div class="status-info">
        <div class="status-item">
          <span class="status-label">本地视频:</span>
          <span id="localVideoStatus" class="status-value disconnected">未连接</span>
        </div>
        <div class="status-item">
          <span class="status-label">远程视频:</span>
          <span id="remoteVideoStatus" class="status-value disconnected">未连接</span>
        </div>
        <div class="status-item">
          <span class="status-label">房间状态:</span>
          <span id="roomStatus" class="status-value disconnected">未加入</span>
        </div>
        <div class="status-item">
          <span class="status-label">连接状态:</span>
          <span id="connectionStatus" class="status-value disconnected">未连接</span>
        </div>
      </div>
    </div>
    
    <div class="logs-section">
      <h3>日志信息</h3>
      <div id="logs" class="logs-container"></div>
      <button id="clearLogs" class="btn-secondary">清空日志</button>
    </div>
  </div>
`

setupWebRTC()
