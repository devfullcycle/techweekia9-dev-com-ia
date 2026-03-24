import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { PaginatedResult } from '../common/types/paginated-result.type.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { ProductQueryDto } from './dto/product-query.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { UpdateStockDto } from './dto/update-stock.dto.js';
import { Product } from './entities/product.entity.js';
import { StockStatus } from './enums/stock-status.enum.js';
import { ProductsService } from './products.service.js';

type ProductWithStockStatus = Product & { stockStatus: StockStatus };

function enrichWithStockStatus(
  product: Product,
  service: ProductsService,
): ProductWithStockStatus {
  return { ...product, stockStatus: service.getStockStatus(product.stock) };
}

@Controller('products')
export class ProductsController {
  constructor(private readonly service: ProductsService) {}

  @Get()
  async findAll(
    @Query() query: ProductQueryDto,
  ): Promise<PaginatedResult<ProductWithStockStatus>> {
    const result = await this.service.findAll(query);
    return {
      ...result,
      data: result.data.map((p) => enrichWithStockStatus(p, this.service)),
    };
  }

  @Get(':idOrSlug')
  async findOne(
    @Param('idOrSlug') idOrSlug: string,
  ): Promise<ProductWithStockStatus> {
    const product = await this.service.findOne(idOrSlug);
    return enrichWithStockStatus(product, this.service);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateProductDto): Promise<Product> {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
  ): Promise<Product> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string): Promise<void> {
    return this.service.remove(id);
  }

  @Patch(':id/stock')
  updateStock(
    @Param('id') id: string,
    @Body() dto: UpdateStockDto,
  ): Promise<Product> {
    return this.service.updateStock(id, dto);
  }
}
