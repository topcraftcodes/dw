import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { Public } from './decorators/public.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * POST /auth/register
   * Open route — no JWT required.
   * Returns { accessToken } on success; 409 on duplicate email; 400 on invalid DTO.
   * Creates a USER-role account.
   */
  @Public()
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  /**
   * POST /auth/register/admin
   * Open route — no JWT required (open admin self-signup, no gate by design).
   * Returns { accessToken } on success; 409 on duplicate email; 400 on invalid DTO.
   * Creates an ADMIN-role account. Same DTO shape as /auth/register.
   */
  @Public()
  @Post('register/admin')
  registerAdmin(@Body() dto: RegisterDto) {
    return this.authService.registerAdmin(dto);
  }

  /**
   * POST /auth/login
   * Open route — no JWT required.
   * Returns { accessToken } on success; 401 on bad credentials.
   */
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }
}
