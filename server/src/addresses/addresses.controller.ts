import { Controller, Get, Post, Patch, Delete, Param, Body } from '@nestjs/common';
import { AddressesService } from './addresses.service';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/jwt.strategy';

@Controller('addresses')
export class AddressesController {
  constructor(private readonly addressesService: AddressesService) {}

  @Get()
  async findAll(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.addressesService.findAll(user.id);
    return { success: true, message: 'Addresses retrieved successfully', data };
  }

  @Post()
  async create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateAddressDto) {
    const data = await this.addressesService.create(user.id, dto);
    return { success: true, message: 'Address created successfully', data };
  }

  @Patch(':id')
  async update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateAddressDto) {
    const data = await this.addressesService.update(user.id, id, dto);
    return { success: true, message: 'Address updated successfully', data };
  }

  @Delete(':id')
  async remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    const data = await this.addressesService.remove(user.id, id);
    return { success: true, message: 'Address deleted successfully', data };
  }
}
