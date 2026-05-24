import { IsInt, IsNotEmpty, IsString, Min } from 'class-validator';

/**
 * DTO for POST /concerts (ADMIN only).
 *
 * totalSeats: int, minimum 1 — the service will set availableSeats = totalSeats
 * on creation. The counter is then managed atomically via $transaction.
 *
 * ValidationPipe with { transform: true } is registered globally in main.ts,
 * so numeric strings in JSON bodies are coerced automatically.
 */
export class CreateConcertDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  description!: string;

  @IsInt()
  @Min(1)
  totalSeats!: number;
}
