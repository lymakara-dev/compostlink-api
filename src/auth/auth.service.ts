import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import User from 'src/users/entities/user.entity';
import { SignUpDto } from './dto/signup.dto';
import * as bcrypt from 'bcrypt';
import { SignInDto } from './dto/signin.dto';
import { UsersService } from 'src/users/users.service';
import { Roles } from 'src/users/enum/roles.enum';

@Injectable()
export class AuthService {
  constructor(
    private jwtService: JwtService,
    private userService: UsersService,
  ) {}

  async signUp(
    signUpDto: SignUpDto,
  ): Promise<{ access_token: string; role: Roles }> {
    const { email } = signUpDto;

    const userExists = await this.userService.findByEmail(email);
    if (userExists) throw new UnauthorizedException('User already exist.');

    const user = await this.userService.createUser(signUpDto);
    const { access_token } = this.generateToken(user);
    return {
      access_token,
      role: user.role,
    };
  }

  async signIn(
    signInDto: SignInDto,
  ): Promise<{ access_token: string; user: User; role: Roles }> {
    const { email, password } = signInDto;

    const user = await this.userService.findByEmail(email);

    if (!user) {
      throw new UnauthorizedException('Invalide credentials');
    }

    const isPasswordMatched = await bcrypt.compare(password, user.password);

    if (!isPasswordMatched) {
      throw new UnauthorizedException('Invalide email or password');
    }
    const { access_token } = this.generateToken(user);
    return {
      access_token,
      user,
      role: user.role,
    };
  }

  async signOut() {
    return { message: 'Logged out successfully' };
  }

  private generateToken(user: any) {
    const payload = { sub: user.id, email: user.email };
    return { access_token: this.jwtService.sign(payload) };
  }
}
