import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

const SAFE_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  status: true,
  organizationId: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(organizationId: string) {
    return this.prisma.user.findMany({
      where: { organizationId },
      select: SAFE_USER_SELECT,
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async create(organizationId: string, dto: CreateUserDto) {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException(
        'Ya existe un usuario registrado con ese correo electrónico',
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    return this.prisma.user.create({
      data: {
        email,
        name: dto.name.trim(),
        passwordHash,
        role: dto.role ?? Role.OPERADOR,
        status: 'ACTIVO',
        organizationId,
      },
      select: SAFE_USER_SELECT,
    });
  }

  async update(
    organizationId: string,
    currentUserId: string,
    id: string,
    dto: UpdateUserDto,
  ) {
    const target = await this.prisma.user.findFirst({
      where: { id, organizationId },
    });

    if (!target) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (id === currentUserId) {
      if (dto.status === 'INACTIVO') {
        throw new BadRequestException(
          'No puedes desactivar tu propia cuenta mientras estás conectado',
        );
      }
      if (dto.role && dto.role !== Role.ADMIN) {
        throw new BadRequestException(
          'No puedes quitarte el rol de administrador a ti mismo',
        );
      }
    }

    if (
      target.role === Role.ADMIN &&
      ((dto.role && dto.role !== Role.ADMIN) || dto.status === 'INACTIVO')
    ) {
      const otherActiveAdmins = await this.prisma.user.count({
        where: {
          organizationId,
          role: Role.ADMIN,
          status: 'ACTIVO',
          id: { not: id },
        },
      });
      if (otherActiveAdmins === 0) {
        throw new BadRequestException(
          'Debe permanecer al menos un administrador activo en la organización',
        );
      }
    }

    const passwordHash = dto.password
      ? await bcrypt.hash(dto.password, 10)
      : undefined;

    const invalidateSession =
      Boolean(passwordHash) || dto.status === 'INACTIVO';

    return this.prisma.user.update({
      where: { id },
      data: {
        name: dto.name !== undefined ? dto.name.trim() || null : undefined,
        role: dto.role,
        status: dto.status,
        passwordHash,
        refreshToken: invalidateSession ? null : undefined,
      },
      select: SAFE_USER_SELECT,
    });
  }

  async remove(organizationId: string, currentUserId: string, id: string) {
    if (id === currentUserId) {
      throw new BadRequestException('No puedes eliminar tu propia cuenta');
    }

    const target = await this.prisma.user.findFirst({
      where: { id, organizationId },
    });

    if (!target) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (target.role === Role.ADMIN) {
      const otherAdmins = await this.prisma.user.count({
        where: {
          organizationId,
          role: Role.ADMIN,
          id: { not: id },
        },
      });
      if (otherAdmins === 0) {
        throw new BadRequestException(
          'No se puede eliminar al único administrador de la organización',
        );
      }
    }

    await this.prisma.user.delete({ where: { id } });
    return { deleted: true, id };
  }
}
