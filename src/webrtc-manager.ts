export interface WebRTCState {
  localStream: MediaStream | null
  remoteStream: MediaStream | null
  peerConnection: RTCPeerConnection | null
  localVideoStatus: 'disconnected' | 'connecting' | 'connected'
  remoteVideoStatus: 'disconnected' | 'connecting' | 'connected'
  roomStatus: 'disconnected' | 'connecting' | 'connected'
  connectionStatus: 'disconnected' | 'connecting' | 'connected'
  currentRoom: string | null
  currentUserId: string | null
  targetUserId: string | null
}

export interface WebRTCConfig {
  iceServers: RTCIceServer[]
  audioConstraints: MediaTrackConstraints
  videoConstraints: MediaTrackConstraints
}

export class WebRTCManager {
  private state: WebRTCState = {
    localStream: null,
    remoteStream: null,
    peerConnection: null,
    localVideoStatus: 'disconnected',
    remoteVideoStatus: 'disconnected',
    roomStatus: 'disconnected',
    connectionStatus: 'disconnected',
    currentRoom: null,
    currentUserId: null,
    targetUserId: null
  }

  private config: WebRTCConfig = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ],
    audioConstraints: { echoCancellation: true, noiseSuppression: true },
    videoConstraints: { width: 1280, height: 720, frameRate: 30 }
  }

  private localVideoElement: HTMLVideoElement | null = null
  private remoteVideoElement: HTMLVideoElement | null = null
  private callbacks: { [key: string]: ((data: any) => void)[] } = {}
  private websocket: WebSocket | null = null
  private signalingServerUrl: string = 'ws://localhost:9000'

  constructor() {
    this.initializeEventListeners()
  }

  private initializeEventListeners() {
    // 监听页面卸载事件，清理资源
    window.addEventListener('beforeunload', () => {
      this.cleanup()
    })
  }

  // 设置视频元素
  setVideoElements(localVideo: HTMLVideoElement, remoteVideo: HTMLVideoElement) {
    this.localVideoElement = localVideo
    this.remoteVideoElement = remoteVideo
  }

  // 连接信令服务器
  connectSignalingServer(url?: string): void {
    const serverUrl = url || this.signalingServerUrl
    this.log(`正在连接信令服务器: ${serverUrl}`, 'info')
    
    try {
      this.websocket = new WebSocket(serverUrl)
      
      this.websocket.onopen = () => {
        this.log(`已连接到信令服务器: ${serverUrl}`, 'success')
        this.emit('signalingConnected', { url: serverUrl })
      }
      
      this.websocket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          this.handleSignalingMessage(data)
        } catch (error) {
          this.log(`解析信令消息失败: ${error}`, 'error')
        }
      }
      
      this.websocket.onclose = (event) => {
        this.log(`信令服务器连接已断开 (代码: ${event.code}, 原因: ${event.reason})`, 'warning')
        this.emit('signalingDisconnected', { code: event.code, reason: event.reason })
        
        // 尝试重新连接
        if (event.code !== 1000) { // 1000 是正常关闭
          this.reconnectSignalingServer(serverUrl)
        }
      }
      
      this.websocket.onerror = (error) => {
        this.log(`信令服务器连接错误: ${error}`, 'error')
        this.emit('signalingError', { error })
      }
    } catch (error) {
      this.log(`创建 WebSocket 连接失败: ${error}`, 'error')
      this.emit('signalingError', { error })
    }
  }

  // 重新连接信令服务器
  private reconnectSignalingServer(url: string): void {
    const maxRetries = 3
    let retryCount = 0
    
    const tryReconnect = () => {
      if (retryCount >= maxRetries) {
        this.log('信令服务器重连失败，已达到最大重试次数', 'error')
        return
      }
      
      retryCount++
      this.log(`尝试重新连接信令服务器 (${retryCount}/${maxRetries})...`, 'info')
      
      setTimeout(() => {
        try {
          this.websocket = new WebSocket(url)
          
          this.websocket.onopen = () => {
            this.log(`重新连接信令服务器成功: ${url}`, 'success')
            this.emit('signalingConnected', { url: url })
          }
          
          this.websocket.onmessage = (event) => {
            try {
              const data = JSON.parse(event.data)
              this.handleSignalingMessage(data)
            } catch (error) {
              this.log(`解析信令消息失败: ${error}`, 'error')
            }
          }
          
          this.websocket.onclose = (event) => {
            this.log(`信令服务器连接已断开 (代码: ${event.code}, 原因: ${event.reason})`, 'warning')
            this.emit('signalingDisconnected', { code: event.code, reason: event.reason })
            
            if (event.code !== 1000) {
              tryReconnect()
            }
          }
          
          this.websocket.onerror = (error) => {
            this.log(`信令服务器连接错误: ${error}`, 'error')
            this.emit('signalingError', { error })
          }
        } catch (error) {
          this.log(`重新连接失败: ${error}`, 'error')
          tryReconnect()
        }
      }, 2000 * retryCount) // 指数退避
    }
    
    tryReconnect()
  }

  // 发送信令消息
  private sendSignalingMessage(message: any): void {
    if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
      this.websocket.send(JSON.stringify(message))
    } else {
      this.log('信令服务器未连接', 'warning')
    }
  }

  // 处理信令消息
  private handleSignalingMessage(data: any): void {
    switch (data.type) {
      case 'user-joined':
        this.log(data.message, 'info')
        this.emit('userJoined', data)
        // 如果是新用户加入，且我们已经有本地流，则发起连接
        if (this.state.localStream && this.state.peerConnection) {
          this.initiateConnection(data.userId)
        } else {
          this.log(`等待本地视频开启后发起连接`, 'info')
        }
        break
        
      case 'user-left':
        this.log(data.message, 'info')
        this.emit('userLeft', data)
        break
        
      case 'room-users':
        this.log(`房间内已有用户: ${data.users.join(', ')}`, 'info')
        this.emit('roomUsers', data)
        // 如果房间内已有其他用户，且我们还没有建立连接，则发起连接
        if (data.users.length > 0 && this.state.localStream && this.state.peerConnection) {
          this.initiateConnection(data.users[0])
        } else {
          this.log(`等待本地视频开启后发起连接`, 'info')
        }
        break
        
      case 'offer':
        this.handleOffer(data)
        break
        
      case 'answer':
        this.handleAnswer(data)
        break
        
      case 'ice-candidate':
        this.handleIceCandidate(data)
        break
    }
  }

  // 主动发起连接
  private async initiateConnection(targetUserId: string): Promise<void> {
    try {
      this.log(`正在向用户 ${targetUserId} 发起连接...`, 'info')
      
      // 设置目标用户ID
      this.updateState({ targetUserId })
      
      if (!this.state.peerConnection) {
        this.state.peerConnection = this.createPeerConnection()
      }

      // 添加本地流到连接
      if (this.state.localStream) {
        this.state.localStream.getTracks().forEach(track => {
          this.state.peerConnection!.addTrack(track, this.state.localStream!)
        })
        this.log('本地流已添加到连接', 'info')
      }

      // 创建 offer
      const offer = await this.state.peerConnection.createOffer()
      await this.state.peerConnection.setLocalDescription(offer)

      // 发送 offer 给目标用户
      this.sendSignalingMessage({
        type: 'offer',
        targetUserId: targetUserId,
        offer: offer
      })

      this.log(`已向用户 ${targetUserId} 发送 offer`, 'success')
      
    } catch (error) {
      this.log(`发起连接失败: ${error}`, 'error')
    }
  }

  // 处理接收到的 offer
  private async handleOffer(data: any): Promise<void> {
    try {
      this.log(`收到来自 ${data.from} 的 offer`, 'info')
      
      // 设置目标用户ID
      this.updateState({ targetUserId: data.from })
      
      // 创建 WebRTC 连接
      this.state.peerConnection = this.createPeerConnection()
      
      // 添加本地流
      if (this.state.localStream) {
        this.state.localStream.getTracks().forEach(track => {
          this.state.peerConnection!.addTrack(track, this.state.localStream!)
        })
        this.log('本地流已添加到连接', 'info')
      }
      
      // 设置远程描述
      await this.state.peerConnection.setRemoteDescription(data.offer)
      
      // 创建 answer
      const answer = await this.state.peerConnection.createAnswer()
      await this.state.peerConnection.setLocalDescription(answer)
      
      // 发送 answer
      this.sendSignalingMessage({
        type: 'answer',
        targetUserId: data.from,
        answer: answer
      })
      
      this.log(`已向 ${data.from} 发送 answer`, 'success')
      this.emit('offerReceived', data)
      
    } catch (error) {
      this.log(`处理 offer 失败: ${error}`, 'error')
    }
  }

  // 处理接收到的 answer
  private async handleAnswer(data: any): Promise<void> {
    try {
      this.log(`收到来自 ${data.from} 的 answer`, 'info')
      
      if (this.state.peerConnection) {
        await this.state.peerConnection.setRemoteDescription(data.answer)
        this.emit('answerReceived', data)
      }
    } catch (error) {
      this.log(`处理 answer 失败: ${error}`, 'error')
    }
  }

  // 处理 ICE 候选
  private async handleIceCandidate(data: any): Promise<void> {
    try {
      if (this.state.peerConnection) {
        await this.state.peerConnection.addIceCandidate(data.candidate)
        this.log(`ICE 候选已添加 (来自 ${data.from})`, 'info')
      }
    } catch (error) {
      this.log(`添加 ICE 候选失败: ${error}`, 'error')
    }
  }

  // 注册状态回调
  on(event: string, callback: (data: any) => void) {
    if (!this.callbacks[event]) {
      this.callbacks[event] = []
    }
    this.callbacks[event].push(callback)
  }

  // 触发事件回调
  private emit(event: string, data: any) {
    if (this.callbacks[event]) {
      this.callbacks[event].forEach(callback => callback(data))
    }
  }

  // 获取当前状态
  getState(): WebRTCState {
    return { ...this.state }
  }

  // 更新状态
  private updateState(updates: Partial<WebRTCState>) {
    this.state = { ...this.state, ...updates }
    this.emit('stateChanged', this.state)
  }

  // 日志记录
  log(message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') {
    const timestamp = new Date().toLocaleTimeString()
    const logEntry = {
      message,
      type,
      timestamp
    }
    this.emit('log', logEntry)
    console.log(`[${timestamp}] [${type.toUpperCase()}] ${message}`)
  }

  // 开启本地视频
  async startLocalVideo(): Promise<void> {
    try {
      this.updateState({ localVideoStatus: 'connecting' })
      this.log('正在请求本地视频权限...', 'info')

      // 检查是否支持 mediaDevices
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('浏览器不支持 getUserMedia 或需要 HTTPS 连接')
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: this.config.audioConstraints,
        video: this.config.videoConstraints
      })

      this.state.localStream = stream
      if (this.localVideoElement) {
        this.localVideoElement.srcObject = stream
      }

      this.updateState({ localVideoStatus: 'connected' })
      this.log('本地视频已开启', 'success')

      // 如果已经在房间内且有其他用户，则发起连接
      if (this.state.roomStatus === 'connected' && this.state.peerConnection) {
        this.log('检测到已在房间内，准备发起连接...', 'info')
        // 请求房间内的其他用户列表
        this.sendSignalingMessage({
          type: 'get-users',
          roomId: this.state.currentRoom
        })
      }

    } catch (error) {
      this.updateState({ localVideoStatus: 'disconnected' })
      this.log(`开启本地视频失败: ${error}`, 'error')
      throw error
    }
  }

  // 停止本地视频
  stopLocalVideo(): void {
    if (this.state.localStream) {
      this.state.localStream.getTracks().forEach(track => track.stop())
      this.state.localStream = null
      if (this.localVideoElement) {
        this.localVideoElement.srcObject = null
      }
    }
    this.updateState({ localVideoStatus: 'disconnected' })
    this.log('本地视频已停止', 'info')
  }

  // 创建 WebRTC 连接
  private createPeerConnection(): RTCPeerConnection {
    const pc = new RTCPeerConnection({
      iceServers: this.config.iceServers
    })

    // 监听 ICE 候选
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.log('ICE 候选已生成', 'info')
        this.emit('iceCandidate', event.candidate)
        
        // 发送 ICE 候选给对方
        if (this.state.targetUserId) {
          this.sendSignalingMessage({
            type: 'ice-candidate',
            targetUserId: this.state.targetUserId,
            candidate: event.candidate
          })
          this.log(`ICE 候选已发送给 ${this.state.targetUserId}`, 'info')
        } else {
          this.log('ICE 候选已生成，等待目标用户连接', 'info')
        }
      }
    }

    // 监听连接状态变化
    pc.onconnectionstatechange = () => {
      this.log(`连接状态: ${pc.connectionState}`, 'info')
      switch (pc.connectionState) {
        case 'connected':
          this.updateState({ connectionStatus: 'connected' })
          break
        case 'disconnected':
        case 'failed':
          this.updateState({ connectionStatus: 'disconnected' })
          break
        case 'connecting':
          this.updateState({ connectionStatus: 'connecting' })
          break
      }
    }

    // 监听远程流
    pc.ontrack = (event) => {
      this.log('接收到远程流', 'success')
      this.state.remoteStream = event.streams[0]
      if (this.remoteVideoElement) {
        this.remoteVideoElement.srcObject = event.streams[0]
      }
      this.updateState({ remoteVideoStatus: 'connected' })
    }

    return pc
  }

  // 创建房间（发起方）
  async createRoom(roomId: string, userId: string): Promise<void> {
    try {
      this.updateState({ 
        roomStatus: 'connecting',
        currentRoom: roomId,
        currentUserId: userId,
        targetUserId: null
      })
      this.log(`正在创建房间: ${roomId}`, 'info')

      // 预先创建 WebRTC 连接
      if (!this.state.peerConnection) {
        this.state.peerConnection = this.createPeerConnection()
        this.log('WebRTC 连接已预先创建', 'info')
      }

      // 加入信令服务器房间
      this.sendSignalingMessage({
        type: 'join',
        roomId: roomId,
        userId: userId
      })

      this.log('等待其他用户加入房间...', 'info')
      this.updateState({ roomStatus: 'connected' })
      this.emit('roomCreated', { roomId, userId })

    } catch (error) {
      this.updateState({ roomStatus: 'disconnected' })
      this.log(`创建房间失败: ${error}`, 'error')
      throw error
    }
  }

  // 加入房间（接收方）
  async joinRoom(roomId: string, userId: string): Promise<void> {
    try {
      this.updateState({ 
        roomStatus: 'connecting',
        currentRoom: roomId,
        currentUserId: userId,
        targetUserId: null
      })
      this.log(`正在加入房间: ${roomId}`, 'info')

      // 预先创建 WebRTC 连接
      if (!this.state.peerConnection) {
        this.state.peerConnection = this.createPeerConnection()
        this.log('WebRTC 连接已预先创建', 'info')
      }

      // 加入信令服务器房间
      this.sendSignalingMessage({
        type: 'join',
        roomId: roomId,
        userId: userId
      })

      this.updateState({ roomStatus: 'connected' })
      this.log(`成功加入房间: ${roomId}`, 'success')
      this.emit('roomJoined', { roomId, userId })

    } catch (error) {
      this.updateState({ roomStatus: 'disconnected' })
      this.log(`加入房间失败: ${error}`, 'error')
      throw error
    }
  }

  // 处理 ICE 候选
  async addIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    if (this.state.peerConnection) {
      try {
        await this.state.peerConnection.addIceCandidate(candidate)
        this.log('ICE 候选已添加', 'info')
      } catch (error) {
        this.log(`添加 ICE 候选失败: ${error}`, 'error')
      }
    }
  }

  
  // 离开房间
  leaveRoom(): void {
    // 发送离开消息到信令服务器
    if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
      this.sendSignalingMessage({
        type: 'leave'
      })
    }

    if (this.state.peerConnection) {
      this.state.peerConnection.close()
      this.state.peerConnection = null
    }

    if (this.state.remoteStream) {
      this.state.remoteStream.getTracks().forEach(track => track.stop())
      this.state.remoteStream = null
      if (this.remoteVideoElement) {
        this.remoteVideoElement.srcObject = null
      }
    }

    this.updateState({ 
      roomStatus: 'disconnected',
      connectionStatus: 'disconnected',
      remoteVideoStatus: 'disconnected',
      currentRoom: null,
      currentUserId: null,
      targetUserId: null
    })

    this.log('已离开房间', 'info')
  }

  // 清理资源
  cleanup(): void {
    this.stopLocalVideo()
    this.leaveRoom()
    this.log('WebRTC 资源已清理', 'info')
  }

  // 更新配置
  updateConfig(config: Partial<WebRTCConfig>): void {
    this.config = { ...this.config, ...config }
    this.log('WebRTC 配置已更新', 'info')
  }
}