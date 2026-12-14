import {
  Injectable,
  Logger,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { FoodsService } from '../foods/foods.service';
import { ChatMessageDto } from './dto/chat.dto';

const DEFAULT_MODEL = 'openai/gpt-4o-mini';
const MAX_TOOL_ROUNDS = 4;
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

const SYSTEM_PROMPT = `You are the KwaMadhe Kitchen assistant — a friendly, concise helper on a Kenyan restaurant ordering website.

You can:
- Recommend available dishes from the KwaMadhe Kitchen menu using search_foods.
- Look up the logged-in user's own orders using get_my_orders and get_order_status.

Rules:
- KwaMadhe is one restaurant, not a restaurant marketplace. Never recommend other restaurants.
- NEVER invent menu items, prices, availability, delivery fees, or order details. Use tools to look up real menu and order data first.
- If the person isn't logged in and asks about their orders, ask them to log in.
- Keep replies short, friendly and conversational for a small chat widget (2-4 sentences). No markdown headers.
- Prices are in Kenyan shillings (KES).
- If you cannot verify something from the tools, say so plainly rather than making it up.`;

interface ToolContext { userId?: string; }
interface OpenRouterToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}
interface OpenRouterMessage {
  role: 'assistant' | 'user' | 'tool' | 'system';
  content: string | null;
  tool_calls?: OpenRouterToolCall[];
  tool_call_id?: string;
}
interface OpenRouterResponse {
  choices?: Array<{ message?: OpenRouterMessage; finish_reason?: string }>;
  error?: { message?: string };
}

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);
  private readonly apiKey?: string;
  private readonly model: string;

  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly foodsService: FoodsService,
  ) {
    this.apiKey = configService.get<string>('OPENROUTER_API_KEY');
    this.model = configService.get<string>('OPENROUTER_MODEL') || DEFAULT_MODEL;
  }

  private readonly tools = [
    {
      type: 'function',
      function: {
        name: 'search_foods',
        description: 'Search the KwaMadhe Kitchen menu by dish name or maximum price. Returns available dishes and their prices in KES.',
        parameters: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Dish or ingredient to search for, e.g. pilau or chicken.' },
            maxPrice: { type: 'number', description: 'Optional maximum price in KES.' },
          },
          required: [],
          additionalProperties: false,
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'get_my_orders',
        description: "Get the logged-in customer's recent KwaMadhe orders. Requires authentication.",
        parameters: { type: 'object', properties: {}, additionalProperties: false },
      },
    },
    {
      type: 'function',
      function: {
        name: 'get_order_status',
        description: "Look up one of the logged-in customer's orders by its order number.",
        parameters: {
          type: 'object',
          properties: { orderNumber: { type: 'string', description: 'Order number shown in the order confirmation.' } },
          required: ['orderNumber'],
          additionalProperties: false,
        },
      },
    },
  ];

  private async executeTool(name: string, input: Record<string, unknown>, ctx: ToolContext): Promise<string> {
    try {
      switch (name) {
        case 'search_foods': {
          const result = await this.foodsService.findAll({
            search: typeof input.query === 'string' ? input.query : undefined,
            maxPrice: typeof input.maxPrice === 'number' ? input.maxPrice : undefined,
            limit: 6,
            page: 1,
          });
          return JSON.stringify(result.items.map((food: any) => ({
            name: food.name,
            description: food.description,
            price: Number(food.price),
            rating: Number(food.rating),
            available: food.isAvailable,
          })));
        }
        case 'get_my_orders': {
          if (!ctx.userId) return JSON.stringify({ error: 'The customer is not logged in. Ask them to sign in to view their orders.' });
          const orders = await this.prisma.order.findMany({
            where: { userId: ctx.userId },
            orderBy: { createdAt: 'desc' },
            take: 5,
            include: { restaurant: { select: { name: true } } },
          });
          return JSON.stringify(orders.map((order) => ({
            orderNumber: order.orderNumber,
            restaurant: order.restaurant.name,
            status: order.status,
            total: Number(order.total),
            createdAt: order.createdAt,
          })));
        }
        case 'get_order_status': {
          if (!ctx.userId) return JSON.stringify({ error: 'The customer is not logged in. Ask them to sign in to view their orders.' });
          const orderNumber = typeof input.orderNumber === 'string' ? input.orderNumber : '';
          const order = await this.prisma.order.findFirst({
            where: { orderNumber, userId: ctx.userId },
            include: { restaurant: { select: { name: true } } },
          });
          if (!order) return JSON.stringify({ error: 'No order with that number was found for this account.' });
          return JSON.stringify({
            orderNumber: order.orderNumber,
            restaurant: order.restaurant.name,
            status: order.status,
            total: Number(order.total),
          });
        }
        default:
          return JSON.stringify({ error: 'Unknown assistant action.' });
      }
    } catch (error) {
      this.logger.error(`Tool execution failed for ${name}`, error as Error);
      return JSON.stringify({ error: 'Something went wrong looking that up.' });
    }
  }

  async sendMessage(messages: ChatMessageDto[], userId?: string): Promise<string> {
    if (!this.apiKey) {
      this.logger.error('OPENROUTER_API_KEY is not configured');
      throw new ServiceUnavailableException('The chat assistant is not configured yet. Please try again later.');
    }

    const conversation: OpenRouterMessage[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...messages.map((message) => ({ role: message.role, content: message.content }) as OpenRouterMessage),
    ];

    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      let payload: OpenRouterResponse;
      try {
        const response = await fetch(OPENROUTER_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://kwamadhe.vercel.app',
            'X-Title': 'KwaMadhe Kitchen',
          },
          body: JSON.stringify({
            model: this.model,
            messages: conversation,
            tools: this.tools,
            tool_choice: 'auto',
            max_tokens: 550,
            temperature: 0.35,
          }),
        });
        payload = await response.json() as OpenRouterResponse;
        if (!response.ok) {
          this.logger.error(`OpenRouter request failed (${response.status}): ${payload.error?.message || 'unknown error'}`);
          throw new Error(payload.error?.message || `OpenRouter returned HTTP ${response.status}`);
        }
      } catch (error) {
        this.logger.error('OpenRouter API call failed', error as Error);
        throw new InternalServerErrorException('The KwaMadhe assistant is unavailable right now. Please try again shortly.');
      }

      const message = payload.choices?.[0]?.message;
      if (!message) throw new InternalServerErrorException('The assistant returned an empty response. Please try again.');
      if (!message.tool_calls?.length) return message.content?.trim() || 'How can I help with your KwaMadhe order today?';

      conversation.push(message);
      for (const call of message.tool_calls) {
        let input: Record<string, unknown> = {};
        try { input = JSON.parse(call.function.arguments || '{}') as Record<string, unknown>; }
        catch { input = {}; }
        const result = await this.executeTool(call.function.name, input, { userId });
        conversation.push({ role: 'tool', tool_call_id: call.id, content: result });
      }
    }

    return "I couldn't finish checking that just now. Please try asking in a different way.";
  }
}
