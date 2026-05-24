import { IsNotEmpty, IsUUID } from 'class-validator';

/**
 * DTO for POST /reservations.
 * userId is NEVER accepted from the body — it is always taken from req.user.sub (JWT).
 */
export class CreateReservationDto {
  @IsUUID()
  @IsNotEmpty()
  concertId!: string;
}
