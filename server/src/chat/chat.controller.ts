import { Controller, Post, Body, UseGuards, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { ChatService } from './chat.service';
import { ChatRequestDto } from './dto/chat.dto';
import { Public } from '../common/decorators/public.decorator';
import { OptionalJwtAuthGuard } from '../common/guards/optional-jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/jwt.strategy';

@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  // Public so guests can chat too, but OptionalJwtAuthGuard still populates
  // req.user when a valid token is present — that's how order lookups work
  // for logged-in users without forcing a login wall on the widget itself.
  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post()
  async chat(@Body() dto: ChatRequestDto, @Req() req: Request & { user?: AuthenticatedUser }) {
    const reply = await this.chatService.sendMessage(dto.messages, req.user?.id);
    return { success: true, message: 'Reply generated', data: { reply } };
  }
}
