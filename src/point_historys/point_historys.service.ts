import { Injectable, NotFoundException } from '@nestjs/common';
import { CreatePointHistoryDto } from './dto/create-point_history.dto';
import { UpdatePointHistoryDto } from './dto/update-point_history.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { WasteDonation } from 'src/waste_donations/entities/waste_donation.entity';
import User from 'src/users/entities/user.entity';
import { Repository } from 'typeorm';

@Injectable()
export class PointHistorysService {
  constructor(
    @InjectRepository(WasteDonation)
    private wasteDonationRepository: Repository<WasteDonation>,

    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  create(createPointHistoryDto: CreatePointHistoryDto) {
    return 'This action adds a new pointHistory';
  }

  findAll() {
    const donations = this.wasteDonationRepository.find({
      relations: ['user', 'facility'],
    });

    return donations;
  }

  async findByUserId(userId: number) {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    }

    const donations = await this.wasteDonationRepository.find({
      where: { user: { id: userId } },
      relations: ['user', 'facility'],
    });

    // Customize the return value
    const customizedDonations = donations.map((donation) => ({
      id: donation.id,
      wasteType: donation.wasteType,
      weight: donation.weight,
      status: donation.status,
      pointsAwarded: donation.pointsAwarded,
      donatedAt: donation.donatedAt,
      facilityName: donation.facility.name,
    }));

    return {
      userId: user.id,
      userName: user.name,
      donations: customizedDonations,
    };
  }

  update(id: number, updatePointHistoryDto: UpdatePointHistoryDto) {
    return `This action updates a #${id} pointHistory`;
  }

  remove(id: number) {
    return `This action removes a #${id} pointHistory`;
  }
}
