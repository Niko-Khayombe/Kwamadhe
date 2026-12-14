import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ChatService } from './chat.service';
import { PrismaService } from '../prisma/prisma.service';
import { FoodsService } from '../foods/foods.service';

describe('ChatService', () => {
  let service: ChatService;
  let prisma: { order: { findMany: jest.Mock; findFirst: jest.Mock } };
  let foods: { findAll: jest.Mock };
  const mockFetch = jest.fn();

  beforeEach(async () => {
    mockFetch.mockReset();
    global.fetch = mockFetch as unknown as typeof fetch;
    prisma = { order: { findMany: jest.fn(), findFirst: jest.fn() } };
    foods = { findAll: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatService,
        { provide: ConfigService, useValue: { get: (key: string) => key === 'OPENROUTER_API_KEY' ? 'test-openrouter-key' : undefined } },
        { provide: PrismaService, useValue: prisma },
        { provide: FoodsService, useValue: foods },
      ],
    }).compile();
    service = module.get<ChatService>(ChatService);
  });

  function openRouterResponse(message: Record<string, unknown>, ok = true) {
    mockFetch.mockResolvedValue({
      ok,
      status: ok ? 200 : 401,
      json: async () => ({ choices: [{ message }] }),
    });
  }

  it('sends chat messages to OpenRouter and returns assistant text', async () => {
    openRouterResponse({ role: 'assistant', content: 'Welcome to KwaMadhe Kitchen!' });
    const reply = await service.sendMessage([{ role: 'user', content: 'hello' }]);
    expect(reply).toBe('Welcome to KwaMadhe Kitchen!');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://openrouter.ai/api/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer test-openrouter-key' }),
      }),
    );
  });

  it('asks guests to sign in for order history without querying customer data', async () => {
    mockFetch
      .mockResolvedValueOnce({
        ok: true, status: 200,
        json: async () => ({ choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: 'call-1', type: 'function', function: { name: 'get_my_orders', arguments: '{}' } }] } }] }),
      })
      .mockResolvedValueOnce({
        ok: true, status: 200,
        json: async () => ({ choices: [{ message: { role: 'assistant', content: 'Please sign in to check your orders.' } }] }),
      });
    const reply = await service.sendMessage([{ role: 'user', content: 'show my orders' }]);
    expect(reply).toBe('Please sign in to check your orders.');
    expect(prisma.order.findMany).not.toHaveBeenCalled();
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('scopes order lookups to the requesting user only', async () => {
    prisma.order.findMany.mockResolvedValue([]);
    mockFetch
      .mockResolvedValueOnce({
        ok: true, status: 200,
        json: async () => ({ choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: 'call-1', type: 'function', function: { name: 'get_my_orders', arguments: '{}' } }] } }] }),
      })
      .mockResolvedValueOnce({
        ok: true, status: 200,
        json: async () => ({ choices: [{ message: { role: 'assistant', content: 'There are no orders yet.' } }] }),
      });
    await service.sendMessage([{ role: 'user', content: 'show my orders' }], 'user-42');
    expect(prisma.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-42' } }),
    );
  });

  it('uses menu search tool results rather than inventing dishes', async () => {
    foods.findAll.mockResolvedValue({ items: [{ name: 'Chicken Pilau', description: 'Spiced rice', price: 550, rating: 4.8, isAvailable: true }] });
    mockFetch
      .mockResolvedValueOnce({
        ok: true, status: 200,
        json: async () => ({ choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: 'food-1', type: 'function', function: { name: 'search_foods', arguments: '{"query":"pilau"}' } }] } }] }),
      })
      .mockResolvedValueOnce({
        ok: true, status: 200,
        json: async () => ({ choices: [{ message: { role: 'assistant', content: 'Chicken Pilau is KES 550.' } }] }),
      });
    const reply = await service.sendMessage([{ role: 'user', content: 'Do you have pilau?' }]);
    expect(reply).toContain('KES 550');
    expect(foods.findAll).toHaveBeenCalledWith(expect.objectContaining({ search: 'pilau' }));
  });
});
