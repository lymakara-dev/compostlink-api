import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1741160974028 implements MigrationInterface {
    name = 'Migration1741160974028'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "createdAt"`);
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "updatedAt"`);
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "deletedAt"`);
        await queryRunner.query(`ALTER TABLE "user" ADD "createAt" TIMESTAMP NOT NULL DEFAULT now()`);
        await queryRunner.query(`ALTER TABLE "user" ADD "updateAt" TIMESTAMP NOT NULL DEFAULT now()`);
        await queryRunner.query(`ALTER TABLE "waste_donation" DROP CONSTRAINT "FK_72bce560b04754f36c017bd0b1c"`);
        await queryRunner.query(`ALTER TABLE "user" DROP CONSTRAINT "PK_cace4a159ff9f2512dd42373760"`);
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "id"`);
        await queryRunner.query(`ALTER TABLE "user" ADD "id" SERIAL NOT NULL`);
        await queryRunner.query(`ALTER TABLE "user" ADD CONSTRAINT "PK_cace4a159ff9f2512dd42373760" PRIMARY KEY ("id")`);
        await queryRunner.query(`ALTER TABLE "user" ALTER COLUMN "badges" SET DEFAULT '{[object Object]}'`);
        await queryRunner.query(`ALTER TABLE "waste_donation" DROP COLUMN "userId"`);
        await queryRunner.query(`ALTER TABLE "waste_donation" ADD "userId" integer NOT NULL`);
        await queryRunner.query(`ALTER TABLE "waste_donation" DROP COLUMN "facilityId"`);
        await queryRunner.query(`ALTER TABLE "waste_donation" ADD "facilityId" integer NOT NULL`);
        await queryRunner.query(`ALTER TABLE "waste_donation" ADD CONSTRAINT "FK_72bce560b04754f36c017bd0b1c" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "waste_donation" ADD CONSTRAINT "FK_95c5340cb43e9d3a4dd156c2b87" FOREIGN KEY ("facilityId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "waste_donation" DROP CONSTRAINT "FK_95c5340cb43e9d3a4dd156c2b87"`);
        await queryRunner.query(`ALTER TABLE "waste_donation" DROP CONSTRAINT "FK_72bce560b04754f36c017bd0b1c"`);
        await queryRunner.query(`ALTER TABLE "waste_donation" DROP COLUMN "facilityId"`);
        await queryRunner.query(`ALTER TABLE "waste_donation" ADD "facilityId" uuid NOT NULL`);
        await queryRunner.query(`ALTER TABLE "waste_donation" DROP COLUMN "userId"`);
        await queryRunner.query(`ALTER TABLE "waste_donation" ADD "userId" uuid NOT NULL`);
        await queryRunner.query(`ALTER TABLE "user" ALTER COLUMN "badges" SET DEFAULT '{"[object Object]"}'`);
        await queryRunner.query(`ALTER TABLE "user" DROP CONSTRAINT "PK_cace4a159ff9f2512dd42373760"`);
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "id"`);
        await queryRunner.query(`ALTER TABLE "user" ADD "id" uuid NOT NULL DEFAULT uuid_generate_v4()`);
        await queryRunner.query(`ALTER TABLE "user" ADD CONSTRAINT "PK_cace4a159ff9f2512dd42373760" PRIMARY KEY ("id")`);
        await queryRunner.query(`ALTER TABLE "waste_donation" ADD CONSTRAINT "FK_72bce560b04754f36c017bd0b1c" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "updateAt"`);
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "createAt"`);
        await queryRunner.query(`ALTER TABLE "user" ADD "deletedAt" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "user" ADD "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()`);
        await queryRunner.query(`ALTER TABLE "user" ADD "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()`);
    }

}
