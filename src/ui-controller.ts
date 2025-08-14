import { WebRTCManager, type WebRTCState } from './webrtc-manager'

// UI 控制器
export class WebRTCUIController {
  private webrtc: WebRTCManager
  private localVideoElement!: HTMLVideoElement
  private remoteVideoElement!: HTMLVideoElement
  private startLocalVideoBtn!: HTMLButtonElement
  private stopLocalVideoBtn!: HTMLButtonElement
  private startRemoteVideoBtn!: HTMLButtonElement
  private stopRemoteVideoBtn!: HTMLButtonElement
  private createRoomBtn!: HTMLButtonElement
  private joinRoomBtn!: HTMLButtonElement
  private leaveRoomBtn!: HTMLButtonElement
  private roomIdInput!: HTMLInputElement
  private userIdInput!: HTMLInputElement
  private localVideoStatus!: HTMLElement
  private remoteVideoStatus!: HTMLElement
  private roomStatus!: HTMLElement
  private connectionStatus!: HTMLElement
  private logsContainer!: HTMLElement
  private clearLogsBtn!: HTMLButtonElement

  constructor() {
    this.webrtc = new WebRTCManager()
    this.initializeElements()
    this.setupEventListeners()
    this.setupWebRTCEventListeners()
    this.connectSignalingServer()
  }

  private initializeElements() {
    this.localVideoElement = document.getElementById('localVideo') as HTMLVideoElement
    this.remoteVideoElement = document.getElementById('remoteVideo') as HTMLVideoElement
    this.startLocalVideoBtn = document.getElementById('startLocalVideo') as HTMLButtonElement
    this.stopLocalVideoBtn = document.getElementById('stopLocalVideo') as HTMLButtonElement
    this.startRemoteVideoBtn = document.getElementById('startRemoteVideo') as HTMLButtonElement
    this.stopRemoteVideoBtn = document.getElementById('stopRemoteVideo') as HTMLButtonElement
    this.createRoomBtn = document.getElementById('createRoom') as HTMLButtonElement
    this.joinRoomBtn = document.getElementById('joinRoom') as HTMLButtonElement
    this.leaveRoomBtn = document.getElementById('leaveRoom') as HTMLButtonElement
    this.roomIdInput = document.getElementById('roomId') as HTMLInputElement
    this.userIdInput = document.getElementById('userId') as HTMLInputElement
    this.localVideoStatus = document.getElementById('localVideoStatus') as HTMLElement
    this.remoteVideoStatus = document.getElementById('remoteVideoStatus') as HTMLElement
    this.roomStatus = document.getElementById('roomStatus') as HTMLElement
    this.connectionStatus = document.getElementById('connectionStatus') as HTMLElement
    this.logsContainer = document.getElementById('logs') as HTMLElement
    this.clearLogsBtn = document.getElementById('clearLogs') as HTMLButtonElement

    this.webrtc.setVideoElements(this.localVideoElement, this.remoteVideoElement)
  }

  private setupEventListeners() {
    this.startLocalVideoBtn.addEventListener('click', () => this.startLocalVideo())
    this.stopLocalVideoBtn.addEventListener('click', () => this.stopLocalVideo())
    this.startRemoteVideoBtn.addEventListener('click', () => this.startRemoteVideo())
    this.stopRemoteVideoBtn.addEventListener('click', () => this.stopRemoteVideo())
    this.createRoomBtn.addEventListener('click', () => this.createRoom())
    this.joinRoomBtn.addEventListener('click', () => this.joinRoom())
    this.leaveRoomBtn.addEventListener('click', () => this.leaveRoom())
    this.clearLogsBtn.addEventListener('click', () => this.clearLogs())
  }

  private setupWebRTCEventListeners() {
    this.webrtc.on('log', (logEntry) => this.addLog(logEntry.message, logEntry.type))
    this.webrtc.on('stateChanged', (state) => this.updateUI(state))
    this.webrtc.on('roomCreated', (data) => {
      this.addLog(`房间已创建: ${data.roomId}`, 'success')
    })
    this.webrtc.on('roomJoined', (data) => {
      this.addLog(`已加入房间: ${data.roomId}`, 'success')
    })
    this.webrtc.on('signalingConnected', (data) => {
      this.addLog(`信令服务器已连接: ${data.url}`, 'success')
    })
    this.webrtc.on('signalingDisconnected', () => {
      this.addLog('信令服务器连接已断开', 'warning')
    })
    this.webrtc.on('userJoined', (data) => {
      this.addLog(data.message, 'info')
    })
    this.webrtc.on('userLeft', (data) => {
      this.addLog(data.message, 'info')
    })
    this.webrtc.on('roomUsers', (data) => {
      this.addLog(`房间内已有用户: ${data.users.join(', ')}`, 'info')
    })
  }

  private connectSignalingServer() {
    // 根据当前协议选择 WebSocket URL
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const port = window.location.protocol === 'https:' ? '9443' : '9000'
    const wsUrl = `${protocol}//${window.location.hostname}:${port}`
    this.webrtc.connectSignalingServer(wsUrl)
  }

  private async startLocalVideo() {
    try {
      this.startLocalVideoBtn.disabled = true
      await this.webrtc.startLocalVideo()
    } catch (error) {
      this.addLog(`开启本地视频失败: ${error}`, 'error')
    } finally {
      this.startLocalVideoBtn.disabled = false
    }
  }

  private stopLocalVideo() {
    this.webrtc.stopLocalVideo()
  }

  private async startRemoteVideo() {
    // 模拟连接远程视频
    this.addLog('正在连接远程视频...', 'info')
    this.startRemoteVideoBtn.disabled = true
    
    // 模拟连接过程
    setTimeout(() => {
      this.addLog('远程视频连接成功', 'success')
      this.startRemoteVideoBtn.disabled = false
    }, 2000)
  }

  private stopRemoteVideo() {
    this.webrtc.leaveRoom()
    this.addLog('远程视频已断开', 'info')
  }

  private async createRoom() {
    const roomId = this.roomIdInput.value.trim()
    const userId = this.userIdInput.value.trim()

    if (!roomId || !userId) {
      this.addLog('请输入房间ID和用户ID', 'warning')
      return
    }

    try {
      this.createRoomBtn.disabled = true
      await this.webrtc.createRoom(roomId, userId)
    } catch (error) {
      this.addLog(`创建房间失败: ${error}`, 'error')
    } finally {
      this.createRoomBtn.disabled = false
    }
  }

  private async joinRoom() {
    const roomId = this.roomIdInput.value.trim()
    const userId = this.userIdInput.value.trim()

    if (!roomId || !userId) {
      this.addLog('请输入房间ID和用户ID', 'warning')
      return
    }

    try {
      this.joinRoomBtn.disabled = true
      await this.webrtc.joinRoom(roomId, userId)
    } catch (error) {
      this.addLog(`加入房间失败: ${error}`, 'error')
    } finally {
      this.joinRoomBtn.disabled = false
    }
  }

  private leaveRoom() {
    this.webrtc.leaveRoom()
    this.addLog('已离开房间', 'info')
  }

  private clearLogs() {
    this.logsContainer.innerHTML = ''
  }

  addLog(message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') {
    const logEntry = document.createElement('div')
    logEntry.className = `log-entry ${type}`
    logEntry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`
    this.logsContainer.appendChild(logEntry)
    this.logsContainer.scrollTop = this.logsContainer.scrollHeight
  }

  private updateUI(state: WebRTCState) {
    this.updateStatusElement(this.localVideoStatus, state.localVideoStatus)
    this.updateStatusElement(this.remoteVideoStatus, state.remoteVideoStatus)
    this.updateStatusElement(this.roomStatus, state.roomStatus)
    this.updateStatusElement(this.connectionStatus, state.connectionStatus)

    // 更新按钮状态
    this.startLocalVideoBtn.disabled = state.localVideoStatus === 'connected'
    this.stopLocalVideoBtn.disabled = state.localVideoStatus === 'disconnected'
    this.createRoomBtn.disabled = state.roomStatus === 'connected'
    this.joinRoomBtn.disabled = state.roomStatus === 'connected'
    this.leaveRoomBtn.disabled = state.roomStatus === 'disconnected'
  }

  private updateStatusElement(element: HTMLElement, status: 'disconnected' | 'connecting' | 'connected') {
    element.className = `status-value ${status}`
    switch (status) {
      case 'connected':
        element.textContent = '已连接'
        break
      case 'connecting':
        element.textContent = '连接中'
        break
      case 'disconnected':
        element.textContent = '未连接'
        break
    }
  }
}

// 导出设置函数
export function setupWebRTC() {
  const controller = new WebRTCUIController()
  
  // 添加初始日志
  controller.addLog('WebRTC 测试界面已初始化', 'success')
  controller.addLog('请点击"开启本地视频"开始测试', 'info')
  
  return controller
}