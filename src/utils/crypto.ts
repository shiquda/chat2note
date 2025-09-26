import CryptoJS from 'crypto-js';

const ENCRYPTION_KEY = 'chat2note_secure_key_2024';
const TOKEN_STORAGE_KEY = 'chat2note_encrypted_token';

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

    const encrypted = this.encrypt(token);

    try {
      const storage = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;
      await storage.storage.local.set({
        [TOKEN_STORAGE_KEY]: encrypted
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
      const storage = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;
      const result = await storage.storage.local.get(TOKEN_STORAGE_KEY);
      const encrypted = result[TOKEN_STORAGE_KEY];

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
      const storage = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;
      await storage.storage.local.remove(TOKEN_STORAGE_KEY);
    } catch (error) {
      console.error('Error clearing API token:', error);
      throw new Error('Failed to clear token');
    }
  }

  /**
   * 验证token格式
   */
  static validateTokenFormat(token: string): boolean {
    return token.length > 10;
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