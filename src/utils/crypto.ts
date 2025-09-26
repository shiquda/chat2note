import CryptoJS from 'crypto-js';

const ENCRYPTION_KEY = 'chat2note_secure_key_2024';

export class CryptoUtils {
  /**
   * 加密文本
   */
  static encrypt(text: string): string {
    try {
      const encrypted = CryptoJS.AES.encrypt(text, ENCRYPTION_KEY).toString();
      return encrypted;
    } catch (error) {
      console.error('Encryption error:', error);
      throw new Error('Failed to encrypt data');
    }
  }

  /**
   * 解密文本
   */
  static decrypt(encryptedText: string): string {
    try {
      const bytes = CryptoJS.AES.decrypt(encryptedText, ENCRYPTION_KEY);
      const decrypted = bytes.toString(CryptoJS.enc.Utf8);

      if (!decrypted) {
        throw new Error('Failed to decrypt data - invalid format');
      }

      return decrypted;
    } catch (error) {
      console.error('Decryption error:', error);
      throw new Error('Failed to decrypt data');
    }
  }

  /**
   * 安全地存储API token
   */
  static async storeApiToken(token: string): Promise<void> {
    if (!token) {
      throw new Error('Token cannot be empty');
    }

    // 验证token格式
    if (!token.startsWith('secret_')) {
      throw new Error('Invalid token format');
    }

    const encrypted = this.encrypt(token);

    try {
      await chrome.storage.local.set({
        'chat2note_encrypted_token': encrypted
      });
    } catch (error) {
      console.error('Error storing encrypted token:', error);
      throw new Error('Failed to store token securely');
    }
  }

  /**
   * 获取存储的API token
   */
  static async getApiToken(): Promise<string | null> {
    try {
      const result = await chrome.storage.local.get('chat2note_encrypted_token');
      const encrypted = result['chat2note_encrypted_token'];

      if (!encrypted) {
        return null;
      }

      return this.decrypt(encrypted);
    } catch (error) {
      console.error('Error retrieving API token:', error);
      return null;
    }
  }

  /**
   * 清除存储的API token
   */
  static async clearApiToken(): Promise<void> {
    try {
      await chrome.storage.local.remove('chat2note_encrypted_token');
    } catch (error) {
      console.error('Error clearing API token:', error);
      throw new Error('Failed to clear token');
    }
  }

  /**
   * 验证token格式
   */
  static validateTokenFormat(token: string): boolean {
    return token.startsWith('secret_') && token.length > 20;
  }

  /**
   * 生成安全的随机字符串
   */
  static generateSecureRandom(length: number = 32): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';

    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    return result;
  }
}