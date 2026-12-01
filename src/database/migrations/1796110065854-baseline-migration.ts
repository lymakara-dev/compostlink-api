import { MigrationInterface, QueryRunner } from "typeorm";

export class BaselineMigration1796110065854 implements MigrationInterface {
    name = 'BaselineMigration1796110065854'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."user_role_enum" AS ENUM('User', 'Facility', 'Admin')`);
        await queryRunner.query(`CREATE TABLE "user" ("id" SERIAL NOT NULL, "name" character varying(100) NOT NULL, "email" character varying(100) NOT NULL, "password" character varying(255) NOT NULL, "role" "public"."user_role_enum" NOT NULL, "qrCode" character varying, "location" character varying(100), "totalPoint" integer NOT NULL DEFAULT '0', "badges" text array NOT NULL DEFAULT '{}', "createAt" TIMESTAMP NOT NULL DEFAULT now(), "updateAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_e12875dfb3b1d92d7d7c5377e22" UNIQUE ("email"), CONSTRAINT "UQ_18f83ce519403e997cd0cb4708f" UNIQUE ("qrCode"), CONSTRAINT "PK_cace4a159ff9f2512dd42373760" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."waste_donation_status_enum" AS ENUM('Pending', 'Completed', 'Canceled')`);
        await queryRunner.query(`CREATE TABLE "waste_donation" ("id" SERIAL NOT NULL, "wasteType" character varying NOT NULL, "weight" numeric(10,2) NOT NULL, "scheduleTime" TIMESTAMP, "status" "public"."waste_donation_status_enum" NOT NULL DEFAULT 'Pending', "pointsAwarded" integer NOT NULL DEFAULT '0', "donatedAt" TIMESTAMP NOT NULL DEFAULT now(), "completedAt" TIMESTAMP, "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "userId" integer NOT NULL, "facilityId" integer NOT NULL, CONSTRAINT "PK_916e889539b7ed355d6ff6aa2d4" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_990ef24f07c6e41dcde9a7e4f5" ON "waste_donation" ("userId", "status") `);
        await queryRunner.query(`CREATE INDEX "IDX_bb91cfd8296178480a3605296c" ON "waste_donation" ("facilityId", "status") `);
        await queryRunner.query(`CREATE TYPE "public"."reward_status_enum" AS ENUM('Active', 'Inactive', 'Out of Stock')`);
        await queryRunner.query(`CREATE TABLE "reward" ("id" SERIAL NOT NULL, "title" character varying(100) NOT NULL, "description" character varying(500) NOT NULL DEFAULT '', "imageUrl" character varying(500) NOT NULL, "pointRequired" integer NOT NULL, "stockQuantity" integer NOT NULL DEFAULT '0', "status" "public"."reward_status_enum" NOT NULL DEFAULT 'Active', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_a90ea606c229e380fb341838036" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."redemption_status_enum" AS ENUM('Active', 'Inactive')`);
        await queryRunner.query(`CREATE TABLE "redemption" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "rewardId" integer NOT NULL, "pointSpent" integer NOT NULL, "status" "public"."redemption_status_enum" NOT NULL DEFAULT 'Active', "confirmedById" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "redeemedAt" TIMESTAMP, CONSTRAINT "PK_e96b16cd3061a61305951bc95a3" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "drop_off_location" ("id" SERIAL NOT NULL, "facilityId" integer NOT NULL, "name" character varying(100), "address" character varying(255), "latitude" numeric(9,6) NOT NULL, "longitude" numeric(9,6) NOT NULL, "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_82a1fbc5a883a5010793ade3457" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_5caf568c320ecfbd1a2c6cdae0" ON "drop_off_location" ("facilityId") `);
        await queryRunner.query(`CREATE TYPE "public"."point_transaction_type_enum" AS ENUM('EARN_DONATION', 'REDEEM_REWARD', 'ADJUSTMENT')`);
        await queryRunner.query(`CREATE TABLE "point_transaction" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "amount" integer NOT NULL, "type" "public"."point_transaction_type_enum" NOT NULL, "description" character varying(255), "balanceAfter" integer NOT NULL, "donationId" integer, "redemptionId" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_b56b792bcf7f60a32758005caf7" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_da4a9d3b8494535a9f8c98aaea" ON "point_transaction" ("userId", "createdAt") `);
        await queryRunner.query(`ALTER TABLE "waste_donation" ADD CONSTRAINT "FK_72bce560b04754f36c017bd0b1c" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "waste_donation" ADD CONSTRAINT "FK_95c5340cb43e9d3a4dd156c2b87" FOREIGN KEY ("facilityId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "redemption" ADD CONSTRAINT "FK_100c5ee9806d52b900aa0f9da7b" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "redemption" ADD CONSTRAINT "FK_2b2de5f0f00539602cfd7a9ddfe" FOREIGN KEY ("rewardId") REFERENCES "reward"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "redemption" ADD CONSTRAINT "FK_ebfccaf08727b50ba62b220058e" FOREIGN KEY ("confirmedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "drop_off_location" ADD CONSTRAINT "FK_5caf568c320ecfbd1a2c6cdae04" FOREIGN KEY ("facilityId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "point_transaction" ADD CONSTRAINT "FK_bc41fac2d0be701d5cbcfa8fc12" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "point_transaction" DROP CONSTRAINT "FK_bc41fac2d0be701d5cbcfa8fc12"`);
        await queryRunner.query(`ALTER TABLE "drop_off_location" DROP CONSTRAINT "FK_5caf568c320ecfbd1a2c6cdae04"`);
        await queryRunner.query(`ALTER TABLE "redemption" DROP CONSTRAINT "FK_ebfccaf08727b50ba62b220058e"`);
        await queryRunner.query(`ALTER TABLE "redemption" DROP CONSTRAINT "FK_2b2de5f0f00539602cfd7a9ddfe"`);
        await queryRunner.query(`ALTER TABLE "redemption" DROP CONSTRAINT "FK_100c5ee9806d52b900aa0f9da7b"`);
        await queryRunner.query(`ALTER TABLE "waste_donation" DROP CONSTRAINT "FK_95c5340cb43e9d3a4dd156c2b87"`);
        await queryRunner.query(`ALTER TABLE "waste_donation" DROP CONSTRAINT "FK_72bce560b04754f36c017bd0b1c"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_da4a9d3b8494535a9f8c98aaea"`);
        await queryRunner.query(`DROP TABLE "point_transaction"`);
        await queryRunner.query(`DROP TYPE "public"."point_transaction_type_enum"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_5caf568c320ecfbd1a2c6cdae0"`);
        await queryRunner.query(`DROP TABLE "drop_off_location"`);
        await queryRunner.query(`DROP TABLE "redemption"`);
        await queryRunner.query(`DROP TYPE "public"."redemption_status_enum"`);
        await queryRunner.query(`DROP TABLE "reward"`);
        await queryRunner.query(`DROP TYPE "public"."reward_status_enum"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_bb91cfd8296178480a3605296c"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_990ef24f07c6e41dcde9a7e4f5"`);
        await queryRunner.query(`DROP TABLE "waste_donation"`);
        await queryRunner.query(`DROP TYPE "public"."waste_donation_status_enum"`);
        await queryRunner.query(`DROP TABLE "user"`);
        await queryRunner.query(`DROP TYPE "public"."user_role_enum"`);
    }

}
