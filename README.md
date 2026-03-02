# 🛒 Backend E-Commerce — NestJS + Wompi

Backend completo de una plataforma e-commerce con integración al gateway de pagos **Wompi**. Construido sobre **NestJS** siguiendo **Arquitectura Hexagonal** (Ports & Adapters) y el patrón **Railway-Oriented Programming** para manejo de errores.

> 🌐 **URL de producción:** [https://eco.dev.testbydevelopment.space](https://eco.dev.testbydevelopment.space/)
>
> 📚 **Swagger:** [https://eco.dev.testbydevelopment.space/api/docs](https://eco.dev.testbydevelopment.space/api/docs) &nbsp;|&nbsp; 📖 **Scalar:** [https://eco.dev.testbydevelopment.space/api/reference](https://eco.dev.testbydevelopment.space/api/reference)

---

## Tabla de Contenidos

- [Descripción General](#descripción-general)
- [Stack Tecnológico](#stack-tecnológico)
- [Arquitectura](#arquitectura)
- [Modelos de Datos](#modelos-de-datos)
- [API Endpoints](#api-endpoints)
- [Flujo de Pago](#flujo-de-pago)
- [Integración Wompi](#integración-wompi)
- [Variables de Entorno](#variables-de-entorno)
- [Instalación y Ejecución](#instalación-y-ejecución)
- [Docker](#docker)
- [Documentación de la API](#documentación-de-la-api)
- [Tests](#tests)
- [Estructura del Proyecto](#estructura-del-proyecto)

---

## 📋 Descripción General

Este proyecto implementa el backend de una tienda en línea con las siguientes capacidades:

- 👤 **Gestión de clientes** — CRUD completo con validación de email único y objetos de valor tipados.
- 📦 **Catálogo de productos** — Gestión de inventario, precios, categorías y control de stock.
- 🏷️ **Códigos de descuento** — Descuentos por porcentaje aplicables al proceso de pago.
- 💳 **Procesamiento de pagos** — Integración completa con Wompi para cobros con tarjeta de crédito/débito.
- 🔔 **Webhooks** — Receptor y verificador de eventos de Wompi con firma HMAC.
- 🔄 **Transacciones** — Registro y seguimiento del ciclo de vida de cada transacción.

---

## 🧰 Stack Tecnológico

| Capa | Tecnología |
|---|---|
| Framework | NestJS 11 |
| Lenguaje | TypeScript |
| Base de datos | PostgreSQL 16 |
| ORM | TypeORM |
| Gateway de pagos | Wompi |
| Cliente HTTP | Axios |
| Validación | class-validator / class-transformer |
| Documentación | Swagger UI + Scalar |
| Contenerización | Docker / Docker Compose |
| Testing | Jest |

---

## 🏛️ Arquitectura

El proyecto sigue **Arquitectura Hexagonal** (Ports & Adapters), también conocida como Clean Architecture. Cada módulo se divide en tres capas:

```
módulo/
├── domain/           # Entidades de negocio, puertos, value objects, enums
│   ├── entities/     # Modelos de dominio (sin dependencias de framework)
│   ├── ports/        # Interfaces de repositorio (contratos)
│   ├── value-objects/# Email, Phone, Price — tipos con validación propia
│   ├── enums/        # TransactionStatus y similares
│   └── interfaces/   # Interfaces de APIs externas (Wompi)
├── application/      # Casos de uso, DTOs, servicios de aplicación
│   ├── use-cases/    # Un caso de uso = una operación de negocio
│   ├── dtos/         # Request/Response models con validación
│   └── services/     # Lógica de soporte (calculators, resolvers)
└── infrastructure/   # Implementaciones técnicas — frameworks, BD, HTTP
    ├── adapters/     # Implementaciones de los puertos (repositorios)
    ├── controllers/  # Endpoints HTTP (NestJS controllers)
    ├── clients/      # Clientes HTTP externos (WompiApiClient)
    └── persistence/  # Schemas TypeORM + Mappers dominio<->schema
```

### Manejo de Errores — Railway-Oriented Programming

Se usa una clase `Result<T, E>` ubicada en `src/shared/results.ts` para representar operaciones que pueden fallar sin lanzar excepciones:

```typescript
// Éxito
return Result.ok(customer);

// Fallo
return Result.fail(new Error('Customer not found'));

// Encadenamiento
const result = await findCustomer()
  .bind(customer => validateEmail(customer))
  .map(customer => CustomerResponseDto.fromEntity(customer));
```

---

## 🗄️ Modelos de Datos

### Customer (Clientes)

Tabla: `customers`

| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | `varchar(36)` | PK | UUID generado |
| `email` | `varchar(100)` | UNIQUE, NOT NULL | Email del cliente |
| `fullName` | `varchar(100)` | NOT NULL | Nombre completo |
| `phone` | `varchar(20)` | NOT NULL | Teléfono (validado como E.164) |
| `address` | `varchar(200)` | NOT NULL | Dirección de envío |
| `city` | `varchar(100)` | NOT NULL | Ciudad |
| `country` | `varchar(100)` | NOT NULL | País |
| `postalCode` | `varchar(10)` | NOT NULL | Código postal |
| `createdAt` | `timestamp` | AUTO | Fecha de creación |
| `updatedAt` | `timestamp` | AUTO | Última actualización |

**Value Objects de dominio:**
- `Email` — Normaliza a minúsculas, valida formato RFC.
- `Phone` — Valida que solo contenga dígitos, `+`, `-` y espacios.

---

### Product (Productos)

Tabla: `products`

| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | `uuid` | PK | UUID auto-generado |
| `name` | `varchar(100)` | NOT NULL | Nombre del producto |
| `description` | `text` | NOT NULL | Descripción larga |
| `imgUrl` | `varchar` | NOT NULL | URL de imagen principal |
| `images` | `simple-array` | NULL | URLs de imágenes adicionales |
| `price` | `decimal(10,2)` | NOT NULL | Precio en unidad monetaria |
| `stock` | `int` | NOT NULL | Unidades disponibles |
| `category` | `varchar(100)` | NULL | Categoría del producto |
| `rating` | `decimal(3,1)` | NULL | Puntuación (0.0 – 5.0) |
| `createdAt` | `timestamp` | AUTO | Fecha de creación |
| `updatedAt` | `timestamp` | AUTO | Última actualización |

**Value Object de dominio:**
- `Price` — Garantiza que el precio sea un número positivo.

---

### DiscountCode (Códigos de Descuento)

Tabla: `discount_codes`

| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | `uuid` | PK | UUID auto-generado |
| `code` | `varchar(50)` | UNIQUE, NOT NULL | Código en mayúsculas |
| `discountPercentage` | `int` | NOT NULL, CHECK 1–100 | Porcentaje de descuento |
| `createdAt` | `timestamp` | AUTO | Fecha de creación |
| `updatedAt` | `timestamp` | AUTO | Última actualización |

---

### Payment (Pagos)

Tabla: `payments`

| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | `varchar(36)` | PK | UUID generado |
| `reference` | `varchar(100)` | UNIQUE, NOT NULL | Referencia única del pago |
| `customerId` | `varchar(36)` | FK → customers (RESTRICT) | Cliente que paga |
| `products` | `simple-json` | NOT NULL | Array de `{productId, quantity}` |
| `discountCodeId` | `varchar(36)` | FK → discount_codes (SET NULL), NULL | Código de descuento aplicado |
| `wompiTransactionId` | `varchar(100)` | NULL | ID de transacción en Wompi |
| `status` | `varchar(20)` | NOT NULL | Estado del pago (ver enum) |
| `productPriceInCents` | `bigint` | NOT NULL | Subtotal de productos en centavos |
| `baseFeeInCents` | `bigint` | NOT NULL | Tarifa base del servicio |
| `deliveryFeeInCents` | `bigint` | NOT NULL | Tarifa de envío |
| `discountAmountInCents` | `bigint` | DEFAULT 0 | Monto del descuento aplicado |
| `totalAmountInCents` | `bigint` | NOT NULL | Total cobrado a la tarjeta |
| `currency` | `varchar(3)` | DEFAULT 'COP' | Moneda |
| `installments` | `int` | DEFAULT 1 | Número de cuotas |
| `cardToken` | `varchar(255)` | NOT NULL | Token de tarjeta de Wompi |
| `errorMessage` | `text` | NULL | Mensaje de error si aplica |
| `wompiResponse` | `simple-json` | NULL | Respuesta completa de Wompi |
| `createdAt` | `timestamp` | AUTO | Fecha de creación |
| `updatedAt` | `timestamp` | AUTO | Última actualización |

**Fórmula de cálculo del total:**
```
totalAmountInCents = productPriceInCents - discountAmountInCents + baseFeeInCents + deliveryFeeInCents
discountAmountInCents = floor(productPriceInCents * (discountPercentage / 100))
```

---

### Transaction (Transacciones Wompi)

Tabla: `transactions`

| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | `varchar(36)` | PK | UUID generado localmente |
| `customerId` | `varchar(36)` | NOT NULL | ID del cliente |
| `customerEmail` | `varchar(255)` | NOT NULL | Email para Wompi |
| `amountInCents` | `bigint` | NOT NULL | Monto en centavos |
| `currency` | `varchar(3)` | DEFAULT 'COP' | Moneda |
| `status` | `varchar(20)` | NOT NULL | Estado de la transacción |
| `reference` | `varchar(100)` | NOT NULL | Referencia de pago |
| `acceptanceToken` | `text` | NOT NULL | Token de aceptación T&C Wompi |
| `acceptPersonalAuth` | `text` | NOT NULL | Token de autorización de datos |
| `paymentMethod` | `simple-json` | NULL | Datos del método de pago |
| `wompiTransactionId` | `varchar(100)` | NULL | ID retornado por Wompi |
| `redirectUrl` | `text` | NULL | URL de redirección post-pago |
| `paymentLinkId` | `varchar(100)` | NULL | ID de link de pago Wompi |
| `customerFullName` | `varchar(255)` | NULL | Nombre del cliente |
| `customerPhoneNumber` | `varchar(50)` | NULL | Teléfono del cliente |
| `shippingAddress` | `simple-json` | NULL | Dirección de envío estructurada |
| `metadata` | `simple-json` | NULL | Datos adicionales |
| `errorMessage` | `text` | NULL | Mensaje de error si aplica |
| `createdAt` | `timestamp` | AUTO | Fecha de creación |
| `updatedAt` | `timestamp` | AUTO | Última actualización |

---

### TransactionStatus (Enum de Estados)

```typescript
enum TransactionStatus {
  PENDING  = 'PENDING',   // Creada, esperando respuesta
  APPROVED = 'APPROVED',  // Aprobada por el banco
  DECLINED = 'DECLINED',  // Rechazada por el banco
  VOIDED   = 'VOIDED',    // Anulada
  ERROR    = 'ERROR',     // Error de procesamiento
}
```

**Ciclo de vida:**
```
PENDING --> APPROVED
PENDING --> DECLINED
PENDING --> VOIDED
PENDING --> ERROR
```

---

### Diagrama de Relaciones (ERD simplificado)

```
customers ──────────────────────────────────────────── payments
   id (PK)                                              customerId (FK)
   email (UNIQUE)                                       discountCodeId (FK, nullable)
                                                        products: [{productId, quantity}] (JSON)

discount_codes ─────────────────────────────────────── payments
   id (PK)                                              discountCodeId (FK → SET NULL)
   code (UNIQUE)
   discountPercentage

products ── (referenciados en JSON de payments — no FK directa)
   id (PK)
   stock
   price

transactions ── (relacionada con payments por "reference" — no FK directa)
   id (PK)
   reference
   wompiTransactionId
   status
```

---

## 🚀 API Endpoints

Prefijo global: `/api/v1`

### Clientes — `/api/v1/customers`

| Método | Ruta | Body | Descripción | Respuesta |
|---|---|---|---|---|
| `POST` | `/customers` | `CreateCustomerDto` | Crea un nuevo cliente | `201 CustomerResponseDto` |
| `GET` | `/customers` | — | Lista todos los clientes | `200 CustomerResponseDto[]` |
| `GET` | `/customers?email={email}` | — | Busca cliente por email | `200 CustomerResponseDto` |
| `GET` | `/customers/:id` | — | Obtiene cliente por ID | `200 CustomerResponseDto` |
| `PUT` | `/customers/:id` | `UpdateCustomerDto` | Actualiza un cliente | `200 CustomerResponseDto` |
| `DELETE` | `/customers/:id` | — | Elimina un cliente | `204 No Content` |

**CreateCustomerDto:**
```json
{
  "email": "usuario@correo.com",
  "fullName": "Juan Pérez",
  "phone": "+573001234567",
  "address": "Calle 123 #45-67",
  "city": "Bogotá",
  "country": "Colombia",
  "postalCode": "110111"
}
```

---

### Productos — `/api/v1/products`

| Método | Ruta | Body | Descripción | Respuesta |
|---|---|---|---|---|
| `POST` | `/products` | `CreateProductDto` | Crea un producto | `201 ProductResponseDto` |
| `GET` | `/products` | — | Lista todos los productos | `200 ProductResponseDto[]` |
| `GET` | `/products/:id` | — | Obtiene producto por ID | `200 ProductResponseDto` |
| `PATCH` | `/products/:id` | `UpdateProductDto` | Actualiza un producto | `200 ProductResponseDto` |

**CreateProductDto:**
```json
{
  "name": "Camiseta Premium",
  "description": "Camiseta de algodón 100%",
  "imgUrl": "https://cdn.ejemplo.com/img.jpg",
  "images": ["https://cdn.ejemplo.com/img2.jpg"],
  "price": 59900,
  "stock": 100,
  "category": "Ropa",
  "rating": 4.5
}
```

---

### Códigos de Descuento — `/api/v1/discount-codes`

| Método | Ruta | Body | Descripción | Respuesta |
|---|---|---|---|---|
| `POST` | `/discount-codes` | `CreateDiscountCodeDto` | Crea un código de descuento | `201 DiscountCodeResponseDto` |
| `GET` | `/discount-codes` | — | Lista todos los códigos | `200 DiscountCodeResponseDto[]` |
| `GET` | `/discount-codes/validate/:code` | — | Valida y retorna un código | `200 DiscountCodeResponseDto` |

**CreateDiscountCodeDto:**
```json
{
  "code": "VERANO20",
  "discountPercentage": 20
}
```

---

### Pagos — `/api/v1/payments`

| Método | Ruta | Body | Descripción | Respuesta |
|---|---|---|---|---|
| `POST` | `/payments` | `CreatePaymentDto` | Procesa un pago completo | `201 PaymentResponseDto` |
| `GET` | `/payments/:id` | — | Obtiene pago por ID | `200 PaymentResponseDto` |
| `GET` | `/payments/customer/:email` | — | Pagos de un cliente | `200 PaymentResponseDto[]` |
| `POST` | `/payments/webhook` | `WompiWebhookEvent` | Recibe eventos de Wompi | `200` |
| `POST` | `/payments/:id/sync` | — | Sincroniza estado con Wompi | `200 PaymentResponseDto` |

**CreatePaymentDto:**
```json
{
  "customer": {
    "email": "usuario@correo.com",
    "fullName": "Juan Pérez",
    "phone": "+573001234567",
    "address": "Calle 123 #45-67",
    "city": "Bogotá",
    "country": "Colombia",
    "postalCode": "110111"
  },
  "products": [
    { "productId": "uuid-del-producto", "quantity": 2 }
  ],
  "cardToken": "tok_stagtest_...",
  "installments": 1,
  "discountCode": "VERANO20",
  "sandboxStatus": "APPROVED"
}
```

> `sandboxStatus` es opcional y solo para pruebas en sandbox: `APPROVED | DECLINED | ERROR | PENDING`

---

### Transacciones — `/api/v1/transactions`

| Método | Ruta | Body | Descripción | Respuesta |
|---|---|---|---|---|
| `POST` | `/transactions` | `CreateTransactionDto` | Crea transacción en Wompi | `201 TransactionResponseDto` |
| `GET` | `/transactions/:id` | — | Obtiene transacción por ID | `200 TransactionResponseDto` |
| `GET` | `/transactions/email/:email` | — | Transacciones de un cliente | `200 TransactionResponseDto[]` |
| `PATCH` | `/transactions/:id` | `UpdateTransactionDto` | Actualiza estado | `200 TransactionResponseDto` |

---

### Webhooks — `/api/v1/webhooks`

| Método | Ruta | Body | Descripción |
|---|---|---|---|
| `POST` | `/webhooks/wompi` | `WompiWebhookEvent` | Receptor de eventos Wompi con verificación HMAC |

---

### Wompi Tokens — `/api/v1/wompi`

| Método | Ruta | Descripción | Respuesta |
|---|---|---|---|
| `GET` | `/wompi/acceptance-tokens` | Obtiene tokens de aceptación T&C y datos personales | `200 { acceptanceToken, acceptPersonalAuth }` |
| `POST` | `/wompi/tokenize-card` | Tokeniza una tarjeta (sandbox) | `200 { token }` |

**TokenizeCardDto (sandbox):**
```json
{
  "number": "4242424242424242",
  "cvc": "123",
  "exp_month": "08",
  "exp_year": "28",
  "card_holder": "Juan Pérez"
}
```

---

## 💸 Flujo de Pago

```
Cliente                    Backend                         Wompi
  |                           |                               |
  |-- GET /wompi/acceptance-tokens ----------------------->  |
  |<- acceptanceToken + acceptPersonalAuth ----------------  |
  |                           |                               |
  |-- POST /wompi/tokenize-card --------------------------> |
  |<- cardToken -------------------------------------------  |
  |                           |                               |
  |-- POST /payments -------> |                               |
  |                           |-- Validar/crear cliente       |
  |                           |-- Validar productos + stock   |
  |                           |-- Aplicar descuento           |
  |                           |-- Calcular montos             |
  |                           |-- POST /transactions -------> |
  |                           |<- { wompiId, status } ------  |
  |<- PaymentResponseDto ---- |                               |
  |                           |                               |
  |          (Wompi procesa el cobro de forma asíncrona)      |
  |                           |                               |
  |              +----------- |<-- POST /webhooks/wompi ----  |
  |              | Verificar firma HMAC                        |
  |              | Actualizar status del payment              |
  |              | APPROVED  -> descontar stock               |
  |              | DECLINED  -> restaurar stock               |
  |              | VOIDED    -> restaurar stock               |
  |              +----------- |                               |
```

---

## 🔑 Integración Wompi

### Configuración

Wompi requiere 4 claves de API configuradas como variables de entorno:

| Variable | Descripción |
|---|---|
| `WOMPI_PUBLIC_KEY` | Llave pública para operaciones del cliente |
| `WOMPI_PRIVATE_KEY` | Llave privada para transacciones del servidor |
| `WOMPI_EVENTS_KEY` | Llave para verificar firmas de webhooks |
| `WOMPI_INTEGRITY_KEY` | Llave para generar firmas de integridad |

### Verificación de Webhooks

El endpoint de webhooks implementa verificación HMAC-SHA256:

```
firma = SHA256( reference + amountInCents + currency + status + WOMPI_INTEGRITY_KEY )
```

> Se requiere middleware de **raw body** en NestJS para que la verificación sea correcta (configurado en `main.ts`).

### Ambientes

| Ambiente | URL base |
|---|---|
| Sandbox | `https://api-sandbox.co.uat.wompi.dev/v1` |
| Producción | `https://production.wompi.co/v1` |

Las llaves de sandbox tienen prefijo `stagtest_*`. Las de producción no.

---

## ⚙️ Variables de Entorno

Crea un archivo `.env` en la raíz del proyecto:

```env
# ─── Aplicación ──────────────────────────────────────────────────────────────
NODE_ENV=development
PORT=3001
API_PREFIX=api/v1
BASE_URL=http://localhost:3000

# ─── Base de datos (PostgreSQL) ──────────────────────────────────────────────
DB_TYPE=postgres
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=root
DB_DATABASE=postgres
DB_LOGGING=false
DB_SYNCHRONIZE=true     # true en desarrollo, false en producción

# ─── Wompi ───────────────────────────────────────────────────────────────────
WOMPI_BASE_URL=https://api-sandbox.co.uat.wompi.dev/v1
WOMPI_PUBLIC_KEY=pub_stagtest_xxxxxxxxxxxxxxxxxxxxxxxxxxxxx
WOMPI_PRIVATE_KEY=prv_stagtest_xxxxxxxxxxxxxxxxxxxxxxxxxxxxx
WOMPI_EVENTS_KEY=stagtest_events_xxxxxxxxxxxxxxxxxxxxxxxxxx
WOMPI_INTEGRITY_KEY=stagtest_integrity_xxxxxxxxxxxxxxxxxxxxxxxxxx

# ─── Tarifas del servicio (en centavos COP) ─────────────────────────────────
BASE_FEE=1000      # 10 COP — Tarifa base por transacción
DELIVERY_FEE=5000  # 50 COP — Tarifa de envío
```

---

## 🛠️ Instalación y Ejecución

### Requisitos previos

- Node.js >= 18
- npm >= 9
- PostgreSQL >= 14 (o usar Docker)

### Pasos

```bash
# 1. Clonar el repositorio
git clone https://github.com/tu-usuario/backend-ecommerce.git
cd backend-ecommerce

# 2. Instalar dependencias
npm install

# 3. Configurar variables de entorno
cp .env.example .env
# Editar .env con tus credenciales de Wompi y base de datos

# 4. (Opcional) Levantar PostgreSQL con Docker
docker run --name ecommerce-db \
  -e POSTGRES_PASSWORD=root \
  -e POSTGRES_DB=postgres \
  -p 5432:5432 -d postgres:16-alpine

# 5. Ejecutar en modo desarrollo (hot-reload)
npm run start:dev

# 6. Ejecutar en modo producción
npm run build
npm run start:prod
```

La API estará disponible en: `http://localhost:3001/api/v1`

---

## 🐳 Docker

El proyecto incluye un `docker-compose.yml` con PostgreSQL y NestJS configurados con health checks, límites de memoria y red interna.

```bash
# Levantar todos los servicios
docker compose up -d

# Ver logs en tiempo real
docker compose logs -f

# Detener y eliminar contenedores
docker compose down
```

### Servicios incluidos

| Servicio | Imagen | Puerto | Memoria máx. |
|---|---|---|---|
| `postgres` | postgres:16-alpine | 5432 | 512 MB |
| `nestjs` | build local | 3001 | 1 GB |

**Red interna:** `app-network` — subnet `10.10.0.0/24`

---

## 📚 Documentación de la API

Con la aplicación corriendo, accede a la documentación interactiva:

| Herramienta | Local | Producción |
|---|---|---|
| 📘 Swagger UI | `http://localhost:3001/api/docs` | [/api/docs](https://eco.dev.testbydevelopment.space/api/docs) |
| 📖 Scalar API Reference | `http://localhost:3001/api/reference` | [/api/reference](https://eco.dev.testbydevelopment.space/api/reference) |

---

## 🧪 Tests

### Ejecutar tests

```bash
# Tests unitarios
npm run test

# Tests en modo watch
npm run test:watch

# Reporte de cobertura
npm run test:cov

# Tests E2E
npm run test:e2e
```

### Cobertura de tests

El proyecto cuenta con tests unitarios en todos los niveles de la arquitectura:

| Capa | Qué se testea |
|---|---|
| Value Objects | Email, Phone, Price — validaciones y normalización |
| Domain Entities | Payment, Transaction, DiscountCode — lógica de negocio |
| Use Cases | Flujos de creación, actualización y consulta |
| Repository Adapters | Acceso a BD con mocks de TypeORM |
| Controllers | Endpoints HTTP con mocks de use cases |
| Mappers | Conversión entre entidades de dominio y schemas |
| Services | StockManagerService, WompiIntegrationService |
| E2E | Flujo completo del servidor NestJS |

---

## 📁 Estructura del Proyecto

```
backend-ecommerce/
├── src/
│   ├── config/
│   │   ├── app.config.ts           # Puerto, prefijo, tarifas (BASE_FEE, DELIVERY_FEE)
│   │   ├── database.config.ts      # PostgreSQL + TypeORM
│   │   └── wompi.config.ts         # Claves y URL de Wompi
│   │
│   ├── shared/
│   │   ├── results.ts              # Result<T,E> — Railway-Oriented Programming
│   │   └── filters/
│   │       └── http-exception.filter.ts  # Manejo global de errores HTTP
│   │
│   ├── modules/
│   │   ├── customers/
│   │   │   ├── application/
│   │   │   │   ├── dtos/           # CreateCustomerDto, UpdateCustomerDto, CustomerResponseDto
│   │   │   │   └── use-cases/      # CreateCustomer, GetAll, GetById, GetByEmail, Update, Delete
│   │   │   ├── domain/
│   │   │   │   ├── entities/       # Customer
│   │   │   │   ├── ports/          # CustomerRepositoryPort
│   │   │   │   └── value-objects/  # Email, Phone
│   │   │   └── infrastructure/
│   │   │       ├── adapters/       # CustomerRepositoryAdapter
│   │   │       ├── controllers/    # CustomerController
│   │   │       └── persistence/    # CustomerSchema, CustomerMapper
│   │   │
│   │   ├── products/
│   │   │   ├── application/
│   │   │   │   ├── dtos/           # Product y DiscountCode DTOs
│   │   │   │   ├── services/       # StockManagerService
│   │   │   │   └── use-cases/      # CRUD products + CRUD discount codes
│   │   │   ├── domain/
│   │   │   │   ├── entities/       # Product, DiscountCode
│   │   │   │   ├── ports/          # ProductRepositoryPort, DiscountCodeRepositoryPort
│   │   │   │   └── value-objects/  # Price
│   │   │   └── infrastructure/
│   │   │       ├── adaptaters/     # ProductRepositoryAdapter, DiscountCodeRepositoryAdapter
│   │   │       ├── controllers/    # ProductController, DiscountCodeController
│   │   │       └── persistence/    # Schemas + Mappers
│   │   │
│   │   ├── transactions/
│   │   │   ├── application/
│   │   │   │   ├── dtos/           # CreateTransactionDto, UpdateTransactionDto, TransactionResponseDto
│   │   │   │   ├── services/       # WompiIntegrationService
│   │   │   │   └── use-cases/      # Create, GetById, GetByEmail, UpdateStatus
│   │   │   ├── domain/
│   │   │   │   ├── entities/       # Transaction
│   │   │   │   ├── enums/          # TransactionStatus
│   │   │   │   ├── interfaces/     # WompiApiInterface
│   │   │   │   └── ports/          # TransactionRepositoryPort
│   │   │   └── infrastructure/
│   │   │       ├── adapters/       # TransactionRepositoryAdapter
│   │   │       ├── clients/        # WompiApiClient (Axios)
│   │   │       ├── controllers/    # TransactionController, WebhookController, WompiTokensController
│   │   │       └── persistence/    # TransactionSchema, TransactionMapper
│   │   │
│   │   └── payments/
│   │       ├── application/
│   │       │   ├── dtos/           # CreatePaymentDto, PaymentResponseDto
│   │       │   ├── payment-processing/
│   │       │   │   ├── CustomerResolverService     # Crea o encuentra cliente
│   │       │   │   ├── ProductValidatorService     # Valida stock y existencia
│   │       │   │   ├── AmountsCalculatorService    # Calcula totales y descuentos
│   │       │   │   ├── StockTransitionService      # Decrementa/restaura stock
│   │       │   │   └── WompiTransactionPoller      # Sincroniza estado con Wompi
│   │       │   └── use-cases/      # ProcessPayment, GetById, GetByEmail, HandleWebhook, SyncStatus
│   │       ├── domain/
│   │       │   ├── entities/       # Payment
│   │       │   └── ports/          # PaymentRepositoryPort
│   │       └── infrastructure/
│   │           ├── adapters/       # PaymentRepositoryAdapter
│   │           ├── controllers/    # PaymentController
│   │           └── persistence/    # PaymentSchema, PaymentMapper
│   │
│   ├── app.module.ts               # Módulo raíz
│   ├── app.controller.ts           # GET / — health check
│   ├── app.service.ts
│   └── main.ts                     # Bootstrap: CORS, validación global, raw body, Swagger
│
├── test/
│   └── app.e2e-spec.ts
├── docker-compose.yml
├── .env                            # Variables de entorno (no commitear)
├── .env.example                    # Plantilla de variables de entorno
├── nest-cli.json
├── tsconfig.json
└── package.json
```

---

## 📄 Licencia

MIT
