import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import { PrismaService } from '../prisma/prisma.service';
import { FoodsService } from '../foods/foods.service';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { ChatMessageDto } from './dto/chat.dto';

const MODEL = 'claude-sonnet-4-6';
const MAX_TOOL_ROUNDS = 4;

const SYSTEM_PROMPT = `You are the KwaMadhe assistant — a friendly, concise helper embedded in a Kenyan food-delivery website's chat widget.

You can:
- Recommend food and restaurants using the search_foods and search_restaurants tools
- Look up the logged-in user's own orders using get_my_orders and get_order_status

Rules:
- NEVER invent menu items, prices, restaurant names, or order details. Always use a tool to look real data up before stating it.
- If the person isn't logged in and asks about their orders, tell them to log in — don't guess.
- Keep replies short and conversational, suited to a small chat widget (2-4 sentences, occasional short list). No markdown headers.
- When recommending food, mention the restaurant and price so it's actionable.
- If you don't have real-time info the tools can't answer (e.g. "is my rider close"), say so plainly rather than making it up.`;

interface ToolContext {
  userId?: string;
}

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);
  private readonly client: Anthropic;

  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly foodsService: FoodsService,
    private readonly restaurantsService: RestaurantsService,
  ) {
    this.client = new Anthropic({ apiKey: configService.getOrThrow<string>('ANTHROPIC_API_KEY') });
  }

  private readonly tools: Anthropic.Tool[] = [
    {
      name: 'search_foods',
      description: 'Search available food items by name/restaurant, optionally filtered by max price. Returns up to 5 matches with price and restaurant.',
      input_schema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Free-text search, e.g. "pizza" or "chicken"' },
          maxPrice: { type: 'number', description: 'Optional maximum price in KES' },
        },
      },
    },
    {
      name: 'search_restaurants',
      description: 'Search restaurants by name or cuisine type. Returns up to 5 matches with rating and delivery fee.',
      input_schema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Free-text search, e.g. restaurant name' },
          cuisineType: { type: 'string', description: 'Optional cuisine filter, e.g. "Chinese"' },
        },
      },
    },
    {
      name: 'get_my_orders',
      description: "Get the logged-in user's recent orders (order number, restaurant, status, total). Only works if the user is logged in.",
      input_schema: { type: 'object', properties: {} },
    },
    {
      name: 'get_order_status',
      description: "Get the status of one of the logged-in user's orders by order number (e.g. FO-10025).",
      input_schema: {
        type: 'object',
        properties: {
          orderNumber: { type: 'string', description: 'The order number, e.g. FO-10025' },
        },
        required: ['orderNumber'],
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
            limit: 5,
            page: 1,
          });
          return JSON.stringify(
            result.items.map((f: any) => ({
              name: f.name,
              price: f.price,
              restaurant: f.restaurant?.name,
              rating: f.rating,
              available: f.isAvailable,
            })),
          );
        }
        case 'search_restaurants': {
          const result = await this.restaurantsService.findAll({
            search: typeof input.query === 'string' ? input.query : undefined,
            cuisineType: typeof input.cuisineType === 'string' ? input.cuisineType : undefined,
            limit: 5,
            page: 1,
          });
          return JSON.stringify(
            result.items.map((r: any) => ({
              name: r.name,
              cuisineType: r.cuisineType,
              rating: r.rating,
              deliveryFee: r.deliveryFee,
              isOpen: r.isOpen,
            })),
          );
        }
        case 'get_my_orders': {
          if (!ctx.userId) {
            return JSON.stringify({ error: 'Not logged in — ask the user to log in to check their orders.' });
          }
          const orders = await this.prisma.order.findMany({
            where: { userId: ctx.userId },
            orderBy: { createdAt: 'desc' },
            take: 5,
            include: { restaurant: { select: { name: true } } },
          });
          return JSON.stringify(
            orders.map((o) => ({
              orderNumber: o.orderNumber,
              restaurant: o.restaurant.name,
              status: o.status,
              total: Number(o.total),
              createdAt: o.createdAt,
            })),
          );
        }
        case 'get_order_status': {
          if (!ctx.userId) {
            return JSON.stringify({ error: 'Not logged in — ask the user to log in to check their orders.' });
          }
          const orderNumber = typeof input.orderNumber === 'string' ? input.orderNumber : '';
          const order = await this.prisma.order.findFirst({
            where: { orderNumber, userId: ctx.userId },
            include: { restaurant: { select: { name: true } } },
          });
          if (!order) {
            return JSON.stringify({ error: 'No order found with that number for this account.' });
          }
          return JSON.stringify({
            orderNumber: order.orderNumber,
            restaurant: order.restaurant.name,
            status: order.status,
            total: Number(order.total),
          });
        }
        default:
          return JSON.stringify({ error: `Unknown tool: ${name}` });
      }
    } catch (error) {
      this.logger.error(`Tool execution failed for ${name}`, error as Error);
      return JSON.stringify({ error: 'Something went wrong looking that up.' });
    }
  }

  async sendMessage(messages: ChatMessageDto[], userId?: string): Promise<string> {
    const conversation: Anthropic.MessageParam[] = messages.map((m) => ({ role: m.role, content: m.content }));

    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      let response: Anthropic.Message;
      try {
        response = await this.client.messages.create({
          model: MODEL,
          max_tokens: 500,
          system: SYSTEM_PROMPT,
          tools: this.tools,
          messages: conversation,
        });
      } catch (error) {
        this.logger.error('Anthropic API call failed', error as Error);
        throw new InternalServerErrorException('The assistant is unavailable right now — please try again shortly.');
      }

      if (response.stop_reason !== 'tool_use') {
        const textBlock = response.content.find((block): block is Anthropic.TextBlock => block.type === 'text');
        return textBlock?.text ?? "Sorry, I couldn't come up with a response for that.";
      }

      // Execute every requested tool call, then feed the results back for the next round.
      conversation.push({ role: 'assistant', content: response.content });
      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const block of response.content) {
        if (block.type === 'tool_use') {
          const result = await this.executeTool(block.name, block.input as Record<string, unknown>, { userId });
          toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: result });
        }
      }
      conversation.push({ role: 'user', content: toolResults });
    }

    return "I wasn't able to finish looking that up — could you try rephrasing?";
  }
}
