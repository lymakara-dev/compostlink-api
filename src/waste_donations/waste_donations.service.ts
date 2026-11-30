import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateWasteDonationDto } from './dto/create-waste_donation.dto';
import { UpdateWasteDonationDto } from './dto/update-waste_donation.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { WasteDonation } from './entities/waste_donation.entity';
import { EntityNotFoundError, Repository } from 'typeorm';
import User from 'src/users/entities/user.entity';
import { Roles } from 'src/users/enum/roles.enum';

@Injectable()
export class WasteDonationsService {
  constructor(
    @InjectRepository(WasteDonation)
    private wasteDonationRepository: Repository<WasteDonation>,

    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  async create(createWasteDonationDto: CreateWasteDonationDto) {
    const { userId, facilityId, ...donationData } = createWasteDonationDto;

    // Validate donor role
    let user;
    try {
      user = await this.userRepository.findOneOrFail({
        where: { id: userId, role: Roles.User },
      });
    } catch (error) {
      if (error instanceof EntityNotFoundError) {
        throw new NotFoundException(
          `User with ID ${userId} not found or does not have the correct role`,
        );
      }
      throw error;
    }

    // Validate facility role
    let facility;
    try {
      facility = await this.userRepository.findOneOrFail({
        where: { id: facilityId, role: Roles.Facility },
      });
    } catch (error) {
      if (error instanceof EntityNotFoundError) {
        throw new NotFoundException(
          `Facility with ID ${facilityId} not found or does not have the correct role`,
        );
      }
      throw error;
    }

    // Create waste donation entry with correct relationships
    const donation = this.wasteDonationRepository.create({
      ...donationData,
      user: user, // Assign donor object
      facility: facility, // Assign facility object
    });

    const pointUpdate = user.totalPoint + donation.pointsAwarded;
    await this.userRepository.update(user.id, { totalPoint: pointUpdate });

    return await this.wasteDonationRepository.save(donation);
  }

  async findAll() {
    const donations = await this.wasteDonationRepository.find({
      relations: ['user'],
    });
    return donations;
  }

  findOne(id: number) {
    return `This action returns a #${id} wasteDonation`;
  }

  update(id: number, updateWasteDonationDto: UpdateWasteDonationDto) {
    return `This action updates a #${id} wasteDonation`;
  }

  remove(id: number) {
    return `This action removes a #${id} wasteDonation`;
  }
}
