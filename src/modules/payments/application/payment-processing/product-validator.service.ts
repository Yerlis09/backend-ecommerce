import { Injectable, Logger } from '@nestjs/common';

import { Result } from 'src/shared/results';
import { PaymentProduct } from '../../domain/entities/payment.entity';
import { ProductItemDto } from '../dtos/create-payment.dto';
import { GetProductByIdUseCase } from '../../../products/application/use-cases/get-product-by-id.use-case';

export interface ProductsValidationResult {
  validatedProducts: PaymentProduct[];
  totalProductPriceInCents: number;
}

/**
 * ProductValidatorService
 *
 * Responsabilidad única: validar la lista de productos del checkout.
 * Para cada ítem verifica que el producto exista, que haya stock suficiente
 * y acumula el precio total (precio × cantidad).
 */
@Injectable()
export class ProductValidatorService {
  private readonly logger = new Logger(ProductValidatorService.name);

  constructor(private readonly getProductByIdUseCase: GetProductByIdUseCase) {}

  async validateAndCalculatePrice(
    items: ProductItemDto[],
  ): Promise<Result<ProductsValidationResult, Error>> {
    const validatedProducts: PaymentProduct[] = [];
    let totalProductPriceInCents = 0;

    for (const item of items) {
      const productResult = await this.getProductByIdUseCase.execute(item.productId);

      if (productResult.isFailure) {
        return Result.fail(new Error(`Producto no encontrado: ${item.productId}`));
      }

      const product = productResult.getValue();

      if (product.stock < item.quantity) {
        return Result.fail(
          new Error(
            `Stock insuficiente para "${product.name}": ` +
              `disponible ${product.stock}, solicitado ${item.quantity}`,
          ),
        );
      }

      const priceInCents = Math.round(product.price * 100);
      totalProductPriceInCents += priceInCents * item.quantity;
      validatedProducts.push({ productId: item.productId, quantity: item.quantity });

      this.logger.log(
        `"${product.name}" × ${item.quantity} = ${priceInCents * item.quantity} centavos`,
      );
    }

    return Result.ok({ validatedProducts, totalProductPriceInCents });
  }
}
