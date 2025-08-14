/// <reference types="vite/client" />

// 扩展 Navigator 接口以确保 mediaDevices 可用
interface Navigator {
  mediaDevices: MediaDevices
}

// 扩展 Window 接口
interface Window {
  navigator: Navigator
}
