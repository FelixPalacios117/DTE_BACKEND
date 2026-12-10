import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentOrg } from '../auth/decorators/current-org.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@ApiTags('Usuarios')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Listar usuarios de la organización' })
  findAll(@CurrentOrg() organizationId: string) {
    return this.usersService.findAll(organizationId);
  }

  @Post()
  @ApiOperation({ summary: 'Crear nuevo usuario (operador o administrador)' })
  create(@CurrentOrg() organizationId: string, @Body() dto: CreateUserDto) {
    return this.usersService.create(organizationId, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar nombre, rol, estado o contraseña' })
  update(
    @CurrentOrg() organizationId: string,
    @CurrentUser('userId') currentUserId: string,
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.update(organizationId, currentUserId, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar usuario de la organización' })
  remove(
    @CurrentOrg() organizationId: string,
    @CurrentUser('userId') currentUserId: string,
    @Param('id') id: string,
  ) {
    return this.usersService.remove(organizationId, currentUserId, id);
  }
}
