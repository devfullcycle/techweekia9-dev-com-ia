import { IsInt, IsNotEmpty } from 'class-validator';

export class UpdateStockDto {
  @IsInt()
  @IsNotEmpty()
  quantity: number;
}
