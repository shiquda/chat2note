// 简单的单元测试，验证解析器注册系统
import { ParserRegistry } from '../registry';

// Mock DOM environment
global.document = {
  querySelector: jest.fn(),
  querySelectorAll: jest.fn(() => []),
} as any;

global.window = {
  location: { hostname: 'chat.openai.com' },
} as any;

describe('ParserRegistry', () => {
  beforeEach(() => {
    // 清理环境
    jest.clearAllMocks();
  });

  test('should initialize with registered parsers', () => {
    const supportedSites = ParserRegistry.getSupportedSites();
    expect(supportedSites).toContain('ChatGPT');
    expect(supportedSites).toContain('DeepSeek');
  });

  test('should detect ChatGPT page', () => {
    global.window.location.hostname = 'chat.openai.com';
    expect(ParserRegistry.isCurrentPageSupported()).toBe(true);
    expect(ParserRegistry.getCurrentSiteName()).toBe('ChatGPT');
  });

  test('should detect DeepSeek page', () => {
    global.window.location.hostname = 'chat.deepseek.com';
    expect(ParserRegistry.isCurrentPageSupported()).toBe(true);
    expect(ParserRegistry.getCurrentSiteName()).toBe('DeepSeek');
  });

  test('should not detect unsupported page', () => {
    global.window.location.hostname = 'example.com';
    expect(ParserRegistry.isCurrentPageSupported()).toBe(false);
    expect(ParserRegistry.getCurrentSiteName()).toBe('Unknown');
  });
});