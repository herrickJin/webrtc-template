#!/usr/bin/env node

import { exec } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// 获取当前文件的目录
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log('正在生成自签名 SSL 证书...');

// 证书文件路径
const certPath = path.join(__dirname, 'localhost-cert.pem');
const keyPath = path.join(__dirname, 'localhost-key.pem');

// 检查是否已存在证书
if (fs.existsSync(certPath) && fs.existsSync(keyPath)) {
  console.log('SSL 证书已存在，跳过生成');
  process.exit(0);
}

// 生成自签名证书的 OpenSSL 命令
const command = `openssl req -x509 -newkey rsa:2048 -keyout ${keyPath} -out ${certPath} -days 365 -nodes -subj "/CN=localhost"`;

exec(command, (error, stdout, stderr) => {
  if (error) {
    console.error('生成 SSL 证书失败:', error);
    console.error('请确保已安装 OpenSSL');
    process.exit(1);
  }
  
  console.log('SSL 证书生成成功！');
  console.log(`证书文件: ${certPath}`);
  console.log(`私钥文件: ${keyPath}`);
  console.log('');
  console.log('注意：这是自签名证书，浏览器会显示安全警告，请点击"高级" -> "继续访问"');
});