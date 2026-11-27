import { PerfumeRepository } from '../repositories/perfume.repository';
import { BrandRepository } from '../repositories/brand.repository';
import { pool } from '../config/db';
import {
  Perfume,
  CreatePerfumeDto,
  PerfumeType,
  PerfumeGender,
  PerfumeStatus,
  PerfumePaginationQuery,
  PaginatedPerfumeResult,
  PerfumeOpenBottle,
  PerfumeDecantPrice,
  RegisterDecantDto,
  DecantRegistrationResult,
  PerfumeOpenBottleStatus,
  PerfumeDecantPriceStatus,
} from '../types/perfume.types';
import { AppError } from '../utils/appError';
import { Service, Inject } from 'typedi';

const VALID_TYPES: PerfumeType[] = ['EDP', 'EDT', 'Parfum', 'Cologne'];
const VALID_GENDERS: PerfumeGender[] = ['Male', 'Female', 'Unisex'];
const VALID_STATUSES: PerfumeStatus[] = ['Active', 'Inactive'];

@Service()
export class PerfumeService {
  @Inject(() => PerfumeRepository)
  private perfumeRepo!: PerfumeRepository;

  @Inject(() => BrandRepository)
  private brandRepo!: BrandRepository;

  async getAllPerfumes(): Promise<Perfume[]> {
    return this.perfumeRepo.findAll();
  }

  async getPerfumes(query: PerfumePaginationQuery = {}): Promise<PaginatedPerfumeResult> {
    const pageNum = Number(query.currPage ?? query.page) || 1;
    const limitNum = Number(query.pageSize ?? query.limit) || 10;
    const page = Math.max(1, pageNum);
    const limit = Math.max(1, Math.min(100, limitNum));
    const search = query.search ? String(query.search).trim() : undefined;

    const { items, total } = await this.perfumeRepo.findWithPagination({
      page,
      limit,
      search,
    });

    const totalPages = Math.ceil(total / limit) || 1;

    return {
      items,
      pagination: {
        total,
        currPage: page,
        pageSize: limit,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async getPerfumeBySyskey(syskey: string): Promise<Perfume> {
    if (!syskey || typeof syskey !== 'string' || !syskey.trim()) {
      throw new AppError('Perfume syskey is required', 400);
    }

    const perfume = await this.perfumeRepo.findBySyskey(syskey.trim());
    if (!perfume) {
      throw new AppError('Perfume not found', 404);
    }
    return perfume;
  }

  async createPerfume(dto: CreatePerfumeDto, createdBy?: string): Promise<Perfume> {
    if (!dto || typeof dto !== 'object') {
      throw new AppError('Request body is required', 400);
    }

    // 1. Validate Code
    if (!dto.code || typeof dto.code !== 'string' || !dto.code.trim()) {
      throw new AppError('Perfume code is required', 400);
    }
    const trimmedCode = dto.code.trim();
    if (trimmedCode.length > 50) {
      throw new AppError('Perfume code must not exceed 50 characters', 400);
    }

    // 2. Validate Name
    if (!dto.name || typeof dto.name !== 'string' || !dto.name.trim()) {
      throw new AppError('Perfume name is required', 400);
    }
    const trimmedName = dto.name.trim();
    if (trimmedName.length > 150) {
      throw new AppError('Perfume name must not exceed 150 characters', 400);
    }

    // 3. Validate Brand Syskey
    if (!dto.brand_syskey || typeof dto.brand_syskey !== 'string' || !dto.brand_syskey.trim()) {
      throw new AppError('brand_syskey is required', 400);
    }
    const trimmedBrandSyskey = dto.brand_syskey.trim();
    const brand = await this.brandRepo.findBySyskey(trimmedBrandSyskey);
    if (!brand) {
      throw new AppError(`Brand not found with syskey: ${trimmedBrandSyskey}`, 404);
    }

    // 4. Validate Size (ml)
    if (dto.size_ml === undefined || dto.size_ml === null || typeof dto.size_ml !== 'number' || isNaN(dto.size_ml)) {
      throw new AppError('size_ml is required and must be a number', 400);
    }
    if (dto.size_ml <= 0 || !Number.isInteger(dto.size_ml)) {
      throw new AppError('size_ml must be a positive integer greater than 0', 400);
    }

    // 5. Validate Type (optional, default EDP)
    let type: PerfumeType = 'EDP';
    if (dto.type !== undefined && dto.type !== null) {
      if (!VALID_TYPES.includes(dto.type)) {
        throw new AppError(`type must be one of: ${VALID_TYPES.join(', ')}`, 400);
      }
      type = dto.type;
    }

    // 6. Validate Quantity (optional, default 0)
    let qty = 0;
    if (dto.qty !== undefined && dto.qty !== null) {
      if (typeof dto.qty !== 'number' || isNaN(dto.qty) || dto.qty < 0 || !Number.isInteger(dto.qty)) {
        throw new AppError('qty must be a non-negative integer (>= 0)', 400);
      }
      qty = dto.qty;
    }

    // 7. Validate Gender (optional, default Unisex)
    let gender: PerfumeGender = 'Unisex';
    if (dto.gender !== undefined && dto.gender !== null) {
      if (!VALID_GENDERS.includes(dto.gender)) {
        throw new AppError(`gender must be one of: ${VALID_GENDERS.join(', ')}`, 400);
      }
      gender = dto.gender;
    }

    // 8. Validate Original Price (optional, default 0)
    let originalPrice = 0;
    if (dto.original_price !== undefined && dto.original_price !== null) {
      if (typeof dto.original_price !== 'number' || isNaN(dto.original_price) || dto.original_price < 0) {
        throw new AppError('original_price must be a non-negative number (>= 0)', 400);
      }
      originalPrice = dto.original_price;
    }

    // 9. Validate Sell Price (optional, default 0)
    let sellPrice = 0;
    if (dto.sell_price !== undefined && dto.sell_price !== null) {
      if (typeof dto.sell_price !== 'number' || isNaN(dto.sell_price) || dto.sell_price < 0) {
        throw new AppError('sell_price must be a non-negative number (>= 0)', 400);
      }
      sellPrice = dto.sell_price;
    }

    // 10. Validate Discount Percent (optional, default 0)
    let discountPercent = 0;
    if (dto.discount_percent !== undefined && dto.discount_percent !== null) {
      if (
        typeof dto.discount_percent !== 'number' ||
        isNaN(dto.discount_percent) ||
        dto.discount_percent < 0 ||
        dto.discount_percent > 100
      ) {
        throw new AppError('discount_percent must be a number between 0 and 100', 400);
      }
      discountPercent = dto.discount_percent;
    }

    // 11. Validate Status (optional, default Active)
    let status: PerfumeStatus = 'Active';
    if (dto.status !== undefined && dto.status !== null) {
      if (!VALID_STATUSES.includes(dto.status)) {
        throw new AppError(`status must be one of: ${VALID_STATUSES.join(', ')}`, 400);
      }
      status = dto.status;
    }

    // 12. Check Code Uniqueness
    const existing = await this.perfumeRepo.findByCode(trimmedCode);
    if (existing) {
      throw new AppError(`A perfume with code '${trimmedCode}' already exists`, 409);
    }

    try {
      const created = await this.perfumeRepo.create(
        {
          code: trimmedCode,
          brand_syskey: trimmedBrandSyskey,
          name: trimmedName,
          type,
          size_ml: dto.size_ml,
          qty,
          gender,
          original_price: originalPrice,
          sell_price: sellPrice,
          discount_percent: discountPercent,
          status,
          createdby: createdBy || dto.createdby,
        },
        createdBy || dto.createdby
      );

      // Return created perfume with brand name populated
      return {
        ...created,
        brand_name: brand.name,
      };
    } catch (error: any) {
      if (error?.code === '23505') {
        throw new AppError(`A perfume with code '${trimmedCode}' already exists`, 409);
      }
      if (error?.code === '23503') {
        throw new AppError(`Referenced brand does not exist: ${trimmedBrandSyskey}`, 404);
      }
      if (error?.code === '23514') {
        throw new AppError(`Validation failed on database constraints: ${error.message}`, 400);
      }
      throw error;
    }
  }

  async registerDecant(dto: RegisterDecantDto, createdBy?: string): Promise<DecantRegistrationResult> {
    if (!dto || typeof dto !== 'object') {
      throw new AppError('Request body is required', 400);
    }

    // 1. Identify Perfume
    const rawId = (dto as any).perfume_id ?? (dto as any).perfumeId;
    const rawSyskey = (dto as any).perfume_syskey ?? (dto as any).perfumeSyskey ?? (dto as any).syskey;

    if (rawId === undefined && rawSyskey === undefined) {
      throw new AppError('perfume_id or perfume_syskey is required to register decant', 400);
    }

    let perfume: Perfume | null = null;
    const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (rawId !== undefined && rawId !== null && String(rawId).trim() !== '') {
      const idStr = String(rawId).trim();
      // If client passed a UUID string in perfume_id (e.g. "7b0a8806-2ee9-43c7-9c98-1dcaec9e4cf0")
      if (UUID_REGEX.test(idStr)) {
        perfume = await this.perfumeRepo.findBySyskey(idStr);
      } else {
        const parsedId = Number(idStr);
        if (isNaN(parsedId) || !Number.isInteger(parsedId) || parsedId <= 0) {
          throw new AppError('perfume_id must be a valid positive integer (autoid) or a valid UUID (syskey)', 400);
        }
        perfume = await this.perfumeRepo.findByAutoid(parsedId);
      }
    } else if (rawSyskey !== undefined && rawSyskey !== null && String(rawSyskey).trim() !== '') {
      const syskeyStr = String(rawSyskey).trim();
      perfume = await this.perfumeRepo.findBySyskey(syskeyStr);
    } else {
      throw new AppError('perfume_id or perfume_syskey must not be empty', 400);
    }

    if (!perfume) {
      throw new AppError(`Perfume not found for decant registration with identifier '${rawId || rawSyskey}'`, 404);
    }

    // 2. Validate and prepare Open Bottle details
    const bottleDto = dto.bottle || {};
    const rawCode = (bottleDto.code || dto.code || '').trim();
    if (rawCode && rawCode.length > 50) {
      throw new AppError('Open bottle code must not exceed 50 characters', 400);
    }

    const initialMl = Number(bottleDto.initial_ml ?? dto.initial_ml ?? perfume.size_ml);
    if (isNaN(initialMl) || initialMl <= 0) {
      throw new AppError('initial_ml must be a positive number greater than 0', 400);
    }

    const openedDate = bottleDto.opened_date || dto.opened_date || undefined;

    // 3. Validate Decant Prices
    const rawPrices = dto.prices || dto.decant_prices || [];
    if (!Array.isArray(rawPrices)) {
      throw new AppError('prices must be an array of decant price configurations', 400);
    }

    const seenSizes = new Set<number>();
    const validatedPrices: {
      size_ml: number;
      sell_price: number;
      container_cost: number;
      status: PerfumeDecantPriceStatus;
      qty: number;
    }[] = [];

    for (const p of rawPrices) {
      if (!p || typeof p !== 'object') {
        throw new AppError('Each decant price item must be a valid object', 400);
      }

      const sizeMl = Number(p.size_ml);
      if (isNaN(sizeMl) || sizeMl <= 0) {
        throw new AppError('Decant size_ml must be a number greater than 0', 400);
      }
      if (sizeMl > initialMl) {
        throw new AppError(`Decant size_ml (${sizeMl}ml) cannot exceed bottle initial_ml (${initialMl}ml)`, 400);
      }
      if (seenSizes.has(sizeMl)) {
        throw new AppError(`Duplicate decant price for size ${sizeMl}ml specified in request`, 400);
      }
      seenSizes.add(sizeMl);

      const sellPrice = Number(p.sell_price);
      if (isNaN(sellPrice) || sellPrice < 0) {
        throw new AppError(`Decant sell_price for size ${sizeMl}ml must be a non-negative number`, 400);
      }

      const containerCost = p.container_cost !== undefined ? Number(p.container_cost) : 0;
      if (isNaN(containerCost) || containerCost < 0) {
        throw new AppError(`container_cost for size ${sizeMl}ml must be a non-negative number`, 400);
      }

      const priceStatus = (p.status || 'ACTIVE').toUpperCase();
      if (!['ACTIVE', 'INACTIVE'].includes(priceStatus)) {
        throw new AppError(`Decant price status for size ${sizeMl}ml must be ACTIVE or INACTIVE`, 400);
      }

      const qty = p.qty !== undefined && !isNaN(Number(p.qty)) && Number(p.qty) > 0 ? Number(p.qty) : 1;

      validatedPrices.push({
        size_ml: sizeMl,
        sell_price: sellPrice,
        container_cost: containerCost,
        status: priceStatus as PerfumeDecantPriceStatus,
        qty,
      });
    }

    // 4. Calculate balance_ml: balance_ml = initial_ml - prices[i].size_ml
    const totalDecantedMl = validatedPrices.reduce((sum, p) => sum + (p.size_ml * p.qty), 0);
    let balanceMl: number;
    if (bottleDto.balance_ml !== undefined || dto.balance_ml !== undefined) {
      balanceMl = Number(bottleDto.balance_ml ?? dto.balance_ml);
    } else {
      balanceMl = Number((initialMl - totalDecantedMl).toFixed(1));
    }

    if (isNaN(balanceMl) || balanceMl < 0 || balanceMl > initialMl) {
      throw new AppError(
        `Calculated balance_ml (${balanceMl}ml) is invalid. Total decant size (${totalDecantedMl}ml) cannot exceed initial_ml (${initialMl}ml)`,
        400
      );
    }

    // Determine bottle status based on balance_ml
    let status: PerfumeOpenBottleStatus;
    if (balanceMl === 0) {
      status = 'EMPTY';
    } else {
      const rawStatus = (bottleDto.status || dto.status || 'OPENED').toUpperCase();
      status = ['OPENED', 'EMPTY'].includes(rawStatus) ? (rawStatus as PerfumeOpenBottleStatus) : 'OPENED';
    }

    // 5. Validate stock if deduct_stock requested
    if (dto.deduct_stock) {
      if (perfume.qty < 1) {
        throw new AppError(`Insufficient stock for perfume '${perfume.name}' to open a bottle (current qty: ${perfume.qty})`, 400);
      }
    }

    const userIdentifier = createdBy || dto.createdby || null;

    // 6. Atomic Transaction: create/update open bottle & upsert decant prices
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Deduct inventory stock if requested
      if (dto.deduct_stock) {
        await this.perfumeRepo.decrementPerfumeQty(perfume.autoid, 1, client);
        perfume.qty -= 1;
      }

      let openBottle: PerfumeOpenBottle;
      let bottleCode = rawCode;

      if (bottleCode) {
        const existingBottle = await this.perfumeRepo.findOpenBottleByCode(bottleCode, client);
        if (existingBottle) {
          // If bottle already exists, deduct decanted volume and update balance_ml in perfume_openbottle
          const newBalance = Math.max(0, Number((existingBottle.balance_ml - totalDecantedMl).toFixed(1)));
          openBottle = await this.perfumeRepo.updateOpenBottle(
            existingBottle.autoid,
            {
              balance_ml: newBalance,
              status: newBalance === 0 ? 'EMPTY' : existingBottle.status,
              modifiedby: userIdentifier,
            },
            client
          );
        } else {
          // New bottle with specified code
          openBottle = await this.perfumeRepo.createOpenBottle(
            {
              perfume_id: perfume.syskey,
              code: bottleCode,
              initial_ml: initialMl,
              balance_ml: balanceMl,
              status,
              opened_date: openedDate,
              createdby: userIdentifier,
            },
            client
          );
        }
      } else {
        // Auto-generate code and create open bottle with calculated balance_ml
        bottleCode = await this.perfumeRepo.getNextOpenBottleCode(perfume.syskey, perfume.code, client);
        openBottle = await this.perfumeRepo.createOpenBottle(
          {
            perfume_id: perfume.syskey,
            code: bottleCode,
            initial_ml: initialMl,
            balance_ml: balanceMl,
            status,
            opened_date: openedDate,
            createdby: userIdentifier,
          },
          client
        );
      }

      // Insert/Upsert Decant Prices (using syskey varchar(200) for perfume_id)
      const savedPrices: PerfumeDecantPrice[] = [];
      for (const priceConfig of validatedPrices) {
        const savedPrice = await this.perfumeRepo.upsertDecantPrice(
          {
            perfume_id: perfume.syskey,
            size_ml: priceConfig.size_ml,
            sell_price: priceConfig.sell_price,
            container_cost: priceConfig.container_cost,
            status: priceConfig.status,
            createdby: userIdentifier,
          },
          client
        );
        savedPrices.push(savedPrice);
      }

      await client.query('COMMIT');

      return {
        perfume,
        open_bottle: {
          ...openBottle,
          perfume_syskey: perfume.syskey,
        },
        decant_prices: savedPrices.map((p) => ({
          ...p,
          perfume_syskey: perfume.syskey,
        })),
      };
    } catch (error: any) {
      await client.query('ROLLBACK');
      if (error instanceof AppError) {
        throw error;
      }
      if (error?.code === '23505') {
        throw new AppError(`Duplicate entry constraint violated: ${error.detail || error.message}`, 409);
      }
      if (error?.code === '23514') {
        throw new AppError(`Validation failed on database constraints: ${error.detail || error.message}`, 400);
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async getDecantInfoByPerfume(perfumeIdentifier: string | number): Promise<{
    perfume: Perfume;
    open_bottles: PerfumeOpenBottle[];
    decant_prices: PerfumeDecantPrice[];
  }> {
    let perfume: Perfume | null = null;
    const str = String(perfumeIdentifier).trim();
    const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (UUID_REGEX.test(str)) {
      perfume = await this.perfumeRepo.findBySyskey(str);
    } else if (!isNaN(Number(str))) {
      perfume = await this.perfumeRepo.findByAutoid(Number(str));
    } else {
      perfume = await this.perfumeRepo.findByCode(str);
    }

    if (!perfume) {
      throw new AppError(`Perfume not found with identifier: ${perfumeIdentifier}`, 404);
    }

    const [openBottles, decantPrices] = await Promise.all([
      this.perfumeRepo.findOpenBottlesByPerfumeId(perfume.syskey),
      this.perfumeRepo.findDecantPricesByPerfumeId(perfume.syskey),
    ]);

    return {
      perfume,
      open_bottles: openBottles.map((b) => ({
        ...b,
        perfume_syskey: perfume.syskey,
      })),
      decant_prices: decantPrices.map((p) => ({
        ...p,
        perfume_syskey: perfume.syskey,
      })),
    };
  }
}

export const perfumeService = new PerfumeService();

