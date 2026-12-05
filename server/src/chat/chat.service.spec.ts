import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ChatService } from './chat.service';
import { PrismaService } from '../prisma/prisma.service';
import { FoodsService } from '../foods/foods.service';
import { RestaurantsService } from '../restaurants/restaurants.service';

// Mock the Anthropic SDK so tests never make a real network call — we're
// testing our tool-execution logic, not Anthropic's API.
const mockCreate = jest.fn();
jest.mock('@anthropic-ai/sdk', () => {
  return jest.fn().mockImplementation(() => ({
    messages: { create: mockCreate },
  }));
});

describe('ChatService', () => {
  let service: ChatService;
  let prisma: { order: { findMany: jest.Mock; findFirst: jest.Mock } };

  beforeEach(async () => {
    mockCreate.mockReset();
    prisma = { order: { findMany: jest.fn(), findFirst: jest.fn() } };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatService,
        { provide: ConfigService, useValue: { getOrThrow: () => 'test-api-key' } },
        { provide: PrismaService, useValue: prisma },
        { provide: FoodsService, useValue: { findAll: jest.fn() } },
        { provide: RestaurantsService, useValue: { findAll: jest.fn() } },
      ],
    }).compile();

    service = module.get<ChatService>(ChatService);
  });

  it('returns the assistant text directly when no tool call is needed', async () => {
    mockCreate.mockResolvedValue({
      stop_reason: 'end_turn',
      content: [{ type: 'text', text: 'Hi there!' }],
    });

    const reply = await service.sendMessage([{ role: 'user', content: 'hello' }]);
    expect(reply).toBe('Hi there!');
  });

  it('tells a guest to log in when they ask about orders, without querying the database', async () => {
    mockCreate
      .mockResolvedValueOnce({
        stop_reason: 'tool_use',
        content: [{ type: 'tool_use', id: 'call-1', name: 'get_my_orders', input: {} }],
      })
      .mockResolvedValueOnce({
        stop_reason: 'end_turn',
        content: [{ type: 'text', text: 'You need to log in to check your orders.' }],
      });

    const reply = await service.sendMessage([{ role: 'user', content: "what's my order status" }], undefined);

    expect(reply).toBe('You need to log in to check your orders.');
    expect(prisma.order.findMany).not.toHaveBeenCalled();
  });

  it('scopes order lookups to the requesting user only', async () => {
    prisma.order.findMany.mockResolvedValue([]);
    mockCreate
      .mockResolvedValueOnce({
        stop_reason: 'tool_use',
        content: [{ type: 'tool_use', id: 'call-1', name: 'get_my_orders', input: {} }],
      })
      .mockResolvedValueOnce({
        stop_reason: 'end_turn',
        content: [{ type: 'text', text: 'You have no recent orders.' }],
      });

    await service.sendMessage([{ role: 'user', content: 'show my orders' }], 'user-42');

    expect(prisma.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-42' } }),
    );
  });
});
