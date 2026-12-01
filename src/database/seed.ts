import { DataSource, EntityManager } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { config as loadEnv } from 'dotenv';
loadEnv();

import AppDataSource from '../config/typeorm.config';
import User from '../users/entities/user.entity';
import { Roles } from '../users/enum/roles.enum';
import {
  WasteDonation,
} from '../waste_donations/entities/waste_donation.entity';
import { DonationStatus } from '../waste_donations/enums/donation-status.enum';
import { DropOffLocation } from '../drop_off_locations/entities/drop-off-location.entity';
import { Reward, RewardStatus } from '../rewards/entities/reward.entity';
import {
  Redemption,
  RedemptionStatus,
} from '../redemptions/entities/redemption.entity';
import {
  PointTransaction,
  PointTransactionType,
} from '../points/entities/point-transaction.entity';
import { WasteType } from '../points/waste-type.enum';
import { calculatePoints } from '../points/points.calculator';

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days: number, hour = 10) => {
  const date = new Date(Date.now() - days * DAY);
  date.setHours(hour, 0, 0, 0);
  return date;
};
const daysFromNow = (days: number, hour = 10) => {
  const date = new Date(Date.now() + days * DAY);
  date.setHours(hour, 0, 0, 0);
  return date;
};

/** Badge tiers the web UI knows about, in kilograms. */
const BADGE_TIERS_KG = [1, 5, 10, 25, 50, 100];
const badgesFor = (totalGrams: number): string[] => {
  const kg = totalGrams / 1000;
  return BADGE_TIERS_KG.filter((tier) => kg >= tier).map((tier) =>
    String(tier),
  );
};

interface SeedUser {
  name: string;
  email: string;
  role: Roles;
  password: string;
  location?: string;
}

const USERS: SeedUser[] = [
  {
    name: 'Sokha Chan',
    email: 'sokha@compostlink.dev',
    role: Roles.User,
    password: process.env.SEED_USER_PASSWORD ?? 'Compost1!',
    location: 'Toul Kork, Phnom Penh',
  },
  {
    name: 'Dara Vong',
    email: 'dara@compostlink.dev',
    role: Roles.User,
    password: process.env.SEED_USER_PASSWORD ?? 'Compost1!',
    location: 'Chamkarmon, Phnom Penh',
  },
  {
    name: 'Malis Keo',
    email: 'malis@compostlink.dev',
    role: Roles.User,
    password: process.env.SEED_USER_PASSWORD ?? 'Compost1!',
    location: 'Daun Penh, Phnom Penh',
  },
  {
    name: 'Vanna Meas',
    email: 'vanna@compostlink.dev',
    role: Roles.User,
    password: process.env.SEED_USER_PASSWORD ?? 'Compost1!',
    location: 'Sen Sok, Phnom Penh',
  },
  {
    name: 'Bopha Chea',
    email: 'bopha@compostlink.dev',
    role: Roles.User,
    password: process.env.SEED_USER_PASSWORD ?? 'Compost1!',
    location: 'Chbar Ampov, Phnom Penh',
  },
  {
    name: 'Green Loop Compost',
    email: 'greenloop@compostlink.dev',
    role: Roles.Facility,
    password: process.env.SEED_FACILITY_PASSWORD ?? 'Facility1!',
    location: 'Boeung Keng Kang, Phnom Penh',
  },
  {
    name: 'Riverside Community Garden',
    email: 'riverside@compostlink.dev',
    role: Roles.Facility,
    password: process.env.SEED_FACILITY_PASSWORD ?? 'Facility1!',
    location: 'Russey Keo, Phnom Penh',
  },
  {
    name: 'Eco Hub Tuol Tom Poung',
    email: 'ecohub@compostlink.dev',
    role: Roles.Facility,
    password: process.env.SEED_FACILITY_PASSWORD ?? 'Facility1!',
    location: 'Tuol Tom Poung, Phnom Penh',
  },
  {
    name: 'CompostLink Admin',
    email: process.env.SEED_ADMIN_EMAIL ?? 'admin@compostlink.dev',
    role: Roles.Admin,
    password: process.env.SEED_ADMIN_PASSWORD ?? 'Admin123!',
  },
];

const LOCATIONS: Array<{
  facilityEmail: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  isActive?: boolean;
}> = [
  {
    facilityEmail: 'greenloop@compostlink.dev',
    name: 'Green Loop main yard',
    address: 'St 310, Boeung Keng Kang I, Phnom Penh',
    latitude: 11.5564,
    longitude: 104.9282,
    isActive: true,
  },
  {
    facilityEmail: 'greenloop@compostlink.dev',
    name: 'Green Loop market drop-off',
    address: 'Orussey Market, Phnom Penh',
    latitude: 11.5595,
    longitude: 104.9175,
    isActive: true,
  },
  {
    facilityEmail: 'greenloop@compostlink.dev',
    name: 'Green Loop pop-up booth',
    address: 'Olympic Market, Phnom Penh',
    latitude: 11.5531,
    longitude: 104.9098,
    isActive: false,
  },
  {
    facilityEmail: 'riverside@compostlink.dev',
    name: 'Riverside garden gate',
    address: 'Russey Keo, Phnom Penh',
    latitude: 11.5851,
    longitude: 104.9431,
    isActive: true,
  },
  {
    facilityEmail: 'ecohub@compostlink.dev',
    name: 'Eco Hub Tuol Tom Poung',
    address: 'St 440, Tuol Tom Poung, Phnom Penh',
    latitude: 11.5403,
    longitude: 104.9145,
    isActive: true,
  },
  {
    facilityEmail: 'ecohub@compostlink.dev',
    name: 'Eco Hub Sen Sok',
    address: 'St 1986, Sen Sok, Phnom Penh',
    latitude: 11.5882,
    longitude: 104.8794,
    isActive: true,
  },
];

const REWARDS: Array<{
  title: string;
  description: string;
  imageUrl: string;
  pointRequired: number;
  stockQuantity: number;
  status: RewardStatus;
}> = [
  {
    title: 'Reusable produce bag',
    description: 'Washable cotton bag for market runs.',
    imageUrl: 'https://images.unsplash.com/photo-1591561954557-26941169b49e?w=400',
    pointRequired: 50,
    stockQuantity: 40,
    status: RewardStatus.Active,
  },
  {
    title: 'Compost starter kit',
    description: 'Bucket, bokashi bran and a how-to card.',
    imageUrl: 'https://images.unsplash.com/photo-1591857177580-dc82b9ac4e1e?w=400',
    pointRequired: 300,
    stockQuantity: 12,
    status: RewardStatus.Active,
  },
  {
    title: 'Bamboo utensil set',
    description: 'Fork, spoon, chopsticks and a travel pouch.',
    imageUrl: 'https://images.unsplash.com/photo-1584346133934-a3afd2a33c4c?w=400',
    pointRequired: 200,
    stockQuantity: 0,
    status: RewardStatus.OutOfStock,
  },
  {
    title: 'Farmers market voucher',
    description: '5 USD voucher at the Sunday market.',
    imageUrl: 'https://images.unsplash.com/photo-1488459716781-31db52582fe9?w=400',
    pointRequired: 1000,
    stockQuantity: 20,
    status: RewardStatus.Active,
  },
  {
    title: 'Seedling bundle',
    description: 'Six seasonal vegetable seedlings.',
    imageUrl: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=400',
    pointRequired: 400,
    stockQuantity: 30,
    status: RewardStatus.Active,
  },
  {
    title: 'Limited edition tote',
    description: 'Archived reward, kept for history.',
    imageUrl: 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=400',
    pointRequired: 150,
    stockQuantity: 0,
    status: RewardStatus.Inactive,
  },
  {
    title: 'Organic compost bag (5kg)',
    description: 'Nutrient-rich screened compost for home gardens.',
    imageUrl: 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=400',
    pointRequired: 180,
    stockQuantity: 25,
    status: RewardStatus.Active,
  },
  {
    title: 'Ceramic herb planter',
    description: 'Handcrafted terracotta-finish pot with drainage tray.',
    imageUrl: 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=400',
    pointRequired: 350,
    stockQuantity: 15,
    status: RewardStatus.Active,
  },
  {
    title: 'Stainless steel water bottle',
    description: 'Insulated 750ml reusable bottle for zero-waste commutes.',
    imageUrl: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=400',
    pointRequired: 500,
    stockQuantity: 18,
    status: RewardStatus.Active,
  },
  {
    title: 'Zero-waste kitchen bundle',
    description: 'Beeswax wraps, glass jar set, and compostable sponges.',
    imageUrl: 'https://images.unsplash.com/photo-1584473457406-6240486418e9?w=400',
    pointRequired: 750,
    stockQuantity: 8,
    status: RewardStatus.Active,
  },
];

/** Donation plan per donor: day offset, facility, waste type, grams, status, optional scheduleOffsetDays. */
const DONATION_PLAN: Array<{
  donorEmail: string;
  facilityEmail: string;
  daysAgo: number;
  wasteType: WasteType;
  weight: number;
  status: DonationStatus;
  scheduleOffsetDays?: number;
}> = [
  // Sokha: a 5 day streak ending today, so the tree is healthy.
  { donorEmail: 'sokha@compostlink.dev', facilityEmail: 'greenloop@compostlink.dev', daysAgo: 12, wasteType: WasteType.FoodWaste, weight: 3200, status: DonationStatus.Completed },
  { donorEmail: 'sokha@compostlink.dev', facilityEmail: 'greenloop@compostlink.dev', daysAgo: 9, wasteType: WasteType.VegetableScraps, weight: 1500, status: DonationStatus.Completed },
  { donorEmail: 'sokha@compostlink.dev', facilityEmail: 'riverside@compostlink.dev', daysAgo: 4, wasteType: WasteType.FoodWaste, weight: 2450, status: DonationStatus.Completed },
  { donorEmail: 'sokha@compostlink.dev', facilityEmail: 'greenloop@compostlink.dev', daysAgo: 2, wasteType: WasteType.FoodWaste, weight: 4100, status: DonationStatus.Completed },
  { donorEmail: 'sokha@compostlink.dev', facilityEmail: 'greenloop@compostlink.dev', daysAgo: 1, wasteType: WasteType.VegetableScraps, weight: 1800, status: DonationStatus.Completed },
  { donorEmail: 'sokha@compostlink.dev', facilityEmail: 'greenloop@compostlink.dev', daysAgo: 0, wasteType: WasteType.FoodWaste, weight: 2600, status: DonationStatus.Completed },
  // Sokha: open requests for facility queues + 1 canceled.
  { donorEmail: 'sokha@compostlink.dev', facilityEmail: 'greenloop@compostlink.dev', daysAgo: 0, wasteType: WasteType.FoodWaste, weight: 2000, status: DonationStatus.Pending, scheduleOffsetDays: 1 },
  { donorEmail: 'sokha@compostlink.dev', facilityEmail: 'riverside@compostlink.dev', daysAgo: 0, wasteType: WasteType.VegetableScraps, weight: 1400, status: DonationStatus.Pending, scheduleOffsetDays: 2 },
  { donorEmail: 'sokha@compostlink.dev', facilityEmail: 'ecohub@compostlink.dev', daysAgo: 7, wasteType: WasteType.FoodWaste, weight: 1100, status: DonationStatus.Canceled },
  // Dara: older + recent activity, one pending, one canceled.
  { donorEmail: 'dara@compostlink.dev', facilityEmail: 'riverside@compostlink.dev', daysAgo: 20, wasteType: WasteType.FoodWaste, weight: 5000, status: DonationStatus.Completed },
  { donorEmail: 'dara@compostlink.dev', facilityEmail: 'riverside@compostlink.dev', daysAgo: 15, wasteType: WasteType.VegetableScraps, weight: 2200, status: DonationStatus.Completed },
  { donorEmail: 'dara@compostlink.dev', facilityEmail: 'ecohub@compostlink.dev', daysAgo: 5, wasteType: WasteType.FoodWaste, weight: 3100, status: DonationStatus.Completed },
  { donorEmail: 'dara@compostlink.dev', facilityEmail: 'greenloop@compostlink.dev', daysAgo: 6, wasteType: WasteType.FoodWaste, weight: 900, status: DonationStatus.Canceled },
  { donorEmail: 'dara@compostlink.dev', facilityEmail: 'riverside@compostlink.dev', daysAgo: 0, wasteType: WasteType.VegetableScraps, weight: 1600, status: DonationStatus.Pending, scheduleOffsetDays: 1 },
  // Malis: growing donor, 2 completed + 1 scheduled pending.
  { donorEmail: 'malis@compostlink.dev', facilityEmail: 'greenloop@compostlink.dev', daysAgo: 3, wasteType: WasteType.VegetableScraps, weight: 750, status: DonationStatus.Completed },
  { donorEmail: 'malis@compostlink.dev', facilityEmail: 'ecohub@compostlink.dev', daysAgo: 1, wasteType: WasteType.FoodWaste, weight: 1250, status: DonationStatus.Completed },
  { donorEmail: 'malis@compostlink.dev', facilityEmail: 'ecohub@compostlink.dev', daysAgo: 0, wasteType: WasteType.FoodWaste, weight: 1500, status: DonationStatus.Pending, scheduleOffsetDays: 3 },
  // Vanna: high-tier donor (26.5 kg total -> badges [1, 5, 10, 25]).
  { donorEmail: 'vanna@compostlink.dev', facilityEmail: 'ecohub@compostlink.dev', daysAgo: 25, wasteType: WasteType.FoodWaste, weight: 6500, status: DonationStatus.Completed },
  { donorEmail: 'vanna@compostlink.dev', facilityEmail: 'greenloop@compostlink.dev', daysAgo: 18, wasteType: WasteType.VegetableScraps, weight: 4500, status: DonationStatus.Completed },
  { donorEmail: 'vanna@compostlink.dev', facilityEmail: 'riverside@compostlink.dev', daysAgo: 10, wasteType: WasteType.FoodWaste, weight: 7200, status: DonationStatus.Completed },
  { donorEmail: 'vanna@compostlink.dev', facilityEmail: 'ecohub@compostlink.dev', daysAgo: 4, wasteType: WasteType.VegetableScraps, weight: 4800, status: DonationStatus.Completed },
  { donorEmail: 'vanna@compostlink.dev', facilityEmail: 'greenloop@compostlink.dev', daysAgo: 1, wasteType: WasteType.FoodWaste, weight: 3500, status: DonationStatus.Completed },
  { donorEmail: 'vanna@compostlink.dev', facilityEmail: 'ecohub@compostlink.dev', daysAgo: 0, wasteType: WasteType.VegetableScraps, weight: 2800, status: DonationStatus.Pending, scheduleOffsetDays: 1 },
];

const REDEMPTION_PLAN: Array<{
  donorEmail: string;
  rewardTitle: string;
  status: RedemptionStatus;
  confirmedByEmail?: string;
  createdDaysAgo: number;
  redeemedDaysAgo?: number;
}> = [
  {
    donorEmail: 'sokha@compostlink.dev',
    rewardTitle: 'Compost starter kit',
    status: RedemptionStatus.Inactive,
    confirmedByEmail: 'greenloop@compostlink.dev',
    createdDaysAgo: 3,
    redeemedDaysAgo: 2,
  },
  {
    donorEmail: 'sokha@compostlink.dev',
    rewardTitle: 'Reusable produce bag',
    status: RedemptionStatus.Active,
    createdDaysAgo: 0,
  },
  {
    donorEmail: 'dara@compostlink.dev',
    rewardTitle: 'Reusable produce bag',
    status: RedemptionStatus.Inactive,
    confirmedByEmail: 'riverside@compostlink.dev',
    createdDaysAgo: 5,
    redeemedDaysAgo: 4,
  },
  {
    donorEmail: 'dara@compostlink.dev',
    rewardTitle: 'Organic compost bag (5kg)',
    status: RedemptionStatus.Active,
    createdDaysAgo: 1,
  },
  {
    donorEmail: 'malis@compostlink.dev',
    rewardTitle: 'Reusable produce bag',
    status: RedemptionStatus.Active,
    createdDaysAgo: 0,
  },
  {
    donorEmail: 'vanna@compostlink.dev',
    rewardTitle: 'Ceramic herb planter',
    status: RedemptionStatus.Inactive,
    confirmedByEmail: 'ecohub@compostlink.dev',
    createdDaysAgo: 6,
    redeemedDaysAgo: 5,
  },
  {
    donorEmail: 'vanna@compostlink.dev',
    rewardTitle: 'Seedling bundle',
    status: RedemptionStatus.Inactive,
    confirmedByEmail: 'greenloop@compostlink.dev',
    createdDaysAgo: 2,
    redeemedDaysAgo: 1,
  },
  {
    donorEmail: 'vanna@compostlink.dev',
    rewardTitle: 'Stainless steel water bottle',
    status: RedemptionStatus.Active,
    createdDaysAgo: 0,
  },
];

const ADJUSTMENT_PLAN: Array<{
  donorEmail: string;
  amount: number;
  description: string;
  daysAgo: number;
}> = [
  {
    donorEmail: 'sokha@compostlink.dev',
    amount: 50,
    description: '5-day compost streak bonus',
    daysAgo: 0,
  },
  {
    donorEmail: 'vanna@compostlink.dev',
    amount: 100,
    description: 'Community champion 25kg milestone bonus',
    daysAgo: 1,
  },
];

async function ensureSchema(dataSource: DataSource): Promise<void> {
  const runner = dataSource.createQueryRunner();
  await runner.connect();
  const [{ count }] = await runner.query(
    `SELECT count(*)::int AS count FROM information_schema.tables WHERE table_schema = 'public'`,
  );
  await runner.release();
  if (Number(count) === 0) {
    throw new Error(
      'Database has no tables. Run `npm run migration:run` before seeding.',
    );
  }
}

async function applyPoints(
  manager: EntityManager,
  user: User,
  amount: number,
  type: PointTransactionType,
  extra: Partial<PointTransaction>,
): Promise<void> {
  user.totalPoint += amount;
  await manager.update(User, user.id, { totalPoint: user.totalPoint });
  await manager.save(
    PointTransaction,
    manager.create(PointTransaction, {
      userId: user.id,
      amount,
      type,
      balanceAfter: user.totalPoint,
      description: null,
      donationId: null,
      redemptionId: null,
      ...extra,
    }),
  );
}

async function seed(dataSource: DataSource, reset: boolean): Promise<void> {
  await dataSource.transaction(async (manager) => {
    if (reset) {
      await manager.query(
        `TRUNCATE TABLE "point_transaction", "redemption", "reward", "drop_off_location", "waste_donation", "user" RESTART IDENTITY CASCADE`,
      );
    } else {
      const existing = await manager.count(User);
      if (existing > 0) {
        console.log(
          `Database already has ${existing} users. Set SEED_RESET=true to wipe and reseed.`,
        );
        return;
      }
    }

    // Users. Hash each distinct password once.
    const hashes = new Map<string, string>();
    const users = new Map<string, User>();
    for (const spec of USERS) {
      if (!hashes.has(spec.password)) {
        hashes.set(spec.password, await bcrypt.hash(spec.password, 10));
      }
      const user = await manager.save(
        User,
        manager.create(User, {
          name: spec.name,
          email: spec.email,
          password: hashes.get(spec.password),
          role: spec.role,
          location: spec.location,
          totalPoint: 0,
          badges: [],
        }),
      );
      users.set(spec.email, user);
    }
    const byEmail = (email: string): User => {
      const user = users.get(email);
      if (!user) throw new Error(`Seed user ${email} missing`);
      return user;
    };

    // Drop-off locations.
    for (const spec of LOCATIONS) {
      const facility = byEmail(spec.facilityEmail);
      await manager.save(
        DropOffLocation,
        manager.create(DropOffLocation, {
          facilityId: facility.id,
          facility: { id: facility.id } as User,
          name: spec.name,
          address: spec.address,
          latitude: spec.latitude,
          longitude: spec.longitude,
          isActive: spec.isActive ?? true,
        }),
      );
    }

    // Rewards.
    const rewards = new Map<string, Reward>();
    for (const spec of REWARDS) {
      const reward = await manager.save(
        Reward,
        manager.create(Reward, spec),
      );
      rewards.set(spec.title, reward);
    }

    // Donations. Points are written to the ledger only for Completed ones,
    // which mirrors the live flow (Pending earns nothing).
    const earnedByDonor = new Map<string, number>();
    for (const [index, spec] of DONATION_PLAN.entries()) {
      const donor = byEmail(spec.donorEmail);
      const facility = byEmail(spec.facilityEmail);
      const pointsAwarded =
        spec.status === DonationStatus.Completed
          ? calculatePoints(spec.weight, spec.wasteType)
          : 0;
      const donatedAt = daysAgo(spec.daysAgo, 8 + (index % 8));
      const scheduleTime =
        spec.scheduleOffsetDays !== undefined
          ? daysFromNow(spec.scheduleOffsetDays, 9 + (index % 6))
          : null;

      const donation = await manager.save(
        WasteDonation,
        manager.create(WasteDonation, {
          wasteType: spec.wasteType,
          weight: spec.weight,
          scheduleTime,
          status: spec.status,
          pointsAwarded,
          donatedAt: spec.status === DonationStatus.Pending ? new Date() : donatedAt,
          completedAt:
            spec.status === DonationStatus.Completed ? donatedAt : null,
          user: donor,
          facility,
        }),
      );

      if (pointsAwarded > 0) {
        await applyPoints(manager, donor, pointsAwarded, PointTransactionType.EarnDonation, {
          donationId: donation.id,
          description: `Donation #${donation.id} at ${facility.name}`,
          createdAt: donatedAt,
        });
        earnedByDonor.set(
          spec.donorEmail,
          (earnedByDonor.get(spec.donorEmail) ?? 0) + spec.weight,
        );
      }
    }

    // Point adjustments (streak & milestone bonuses) for profile history.
    for (const spec of ADJUSTMENT_PLAN) {
      const donor = byEmail(spec.donorEmail);
      await applyPoints(manager, donor, spec.amount, PointTransactionType.Adjustment, {
        description: spec.description,
        createdAt: daysAgo(spec.daysAgo, 18),
      });
    }

    // Redemptions across donors & facilities (both Inactive/claimed and Active QR tickets).
    for (const spec of REDEMPTION_PLAN) {
      const donor = byEmail(spec.donorEmail);
      const reward = rewards.get(spec.rewardTitle);
      if (!reward) throw new Error(`Seed reward ${spec.rewardTitle} missing`);
      const confirmedBy = spec.confirmedByEmail
        ? byEmail(spec.confirmedByEmail)
        : null;
      const createdAt = daysAgo(spec.createdDaysAgo, 11);
      const redeemedAt =
        spec.redeemedDaysAgo !== undefined
          ? daysAgo(spec.redeemedDaysAgo, 15)
          : null;

      const redemption = await manager.save(
        Redemption,
        manager.create(Redemption, {
          userId: donor.id,
          user: donor,
          rewardId: reward.id,
          reward,
          pointSpent: reward.pointRequired,
          status: spec.status,
          confirmedById: confirmedBy ? confirmedBy.id : null,
          confirmedBy,
          createdAt,
          redeemedAt,
        }),
      );
      await applyPoints(
        manager,
        donor,
        -reward.pointRequired,
        PointTransactionType.RedeemReward,
        {
          redemptionId: redemption.id,
          description: `Redeemed ${reward.title}`,
          createdAt,
        },
      );
      reward.stockQuantity = Math.max(0, reward.stockQuantity - 1);
      await manager.update(Reward, reward.id, {
        stockQuantity: reward.stockQuantity,
      });
    }

    // Badges derived from completed weight.
    for (const [email, grams] of earnedByDonor) {
      await manager.update(User, byEmail(email).id, {
        badges: badgesFor(grams),
      });
    }
    // Ensure every donor has a badges value, even with no donations.
    for (const spec of USERS.filter((u) => u.role === Roles.User)) {
      const user = byEmail(spec.email);
      if (!earnedByDonor.has(spec.email)) {
        await manager.update(User, { id: user.id }, { badges: [] });
      }
    }
  });
}

async function main(): Promise<void> {
  const dataSource = await AppDataSource.initialize();
  try {
    await ensureSchema(dataSource);
    await seed(dataSource, process.env.SEED_RESET === 'true');
    const users = await dataSource.getRepository(User).find({
      select: { id: true, name: true, email: true, role: true, totalPoint: true, badges: true },
      order: { id: 'ASC' },
    });
    console.log('\nDemo accounts (password in SEED_* env vars):');
    for (const user of users) {
      console.log(
        `  ${user.role.padEnd(8)} ${String(user.email).padEnd(32)} points=${String(user.totalPoint).padStart(5)}  badges=[${user.badges.join(', ')}]`,
      );
    }
    console.log("\nUser:     sokha@compostlink.dev / Compost1!");
    console.log("Facility: greenloop@compostlink.dev / Facility1!");
    console.log("Admin:    admin@compostlink.dev / Admin123!");
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
