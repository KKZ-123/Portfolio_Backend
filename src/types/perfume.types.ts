export type PerfumeType = 'EDP' | 'EDT' | 'Parfum' | 'Cologne';
export type PerfumeGender = 'Male' | 'Female' | 'Unisex';
export type PerfumeStatus = 'Active' | 'Inactive';

export type PerfumeOpenBottleStatus = 'OPENED' | 'EMPTY';
export type PerfumeDecantPriceStatus = 'ACTIVE' | 'INACTIVE';

export interface Perfume {
  autoid: number;
  syskey: string;
  code: string;
  brand_syskey: string;
  brand_name?: string;
  name: string;
  type: PerfumeType;
  size_ml: number;
  qty: number;
  gender: PerfumeGender;
  original_price: number;
  sell_price: number;
  discount_percent: number;
  status: PerfumeStatus;
  createdby?: string | null;
  createddate: Date | string;
  modifiedby?: string | null;
  modifieddate?: Date | string | null;
  balance_ml?: number | null;
  open_bottles?: PerfumeOpenBottle[];
  decant_prices?: PerfumeDecantPrice[];
}

export interface PerfumeOpenBottle {
  autoid: number;
  perfume_id: string;
  perfume_syskey?: string;
  code: string;
  initial_ml: number;
  balance_ml: number;
  status: PerfumeOpenBottleStatus;
  opened_date: Date | string;
  createdby?: string | null;
  createddate: Date | string;
  modifiedby?: string | null;
  modifieddate?: Date | string | null;
}

export interface PerfumeDecantPrice {
  autoid: number;
  perfume_id: string;
  perfume_syskey?: string;
  size_ml: number;
  sell_price: number;
  container_cost: number;
  status: PerfumeDecantPriceStatus;
  createdby?: string | null;
  createddate: Date | string;
  modifiedby?: string | null;
  modifieddate?: Date | string | null;
}

export interface CreateOpenBottleDto {
  code?: string;
  initial_ml?: number;
  balance_ml?: number;
  status?: PerfumeOpenBottleStatus;
  opened_date?: string | Date;
}

export interface CreateDecantPriceDto {
  size_ml: number;
  sell_price: number;
  container_cost?: number;
  status?: PerfumeDecantPriceStatus;
  qty?: number;
}

export interface RegisterDecantDto {
  perfume_id?: number | string;
  perfume_syskey?: string;
  // Flat bottle fields or nested bottle object
  code?: string;
  initial_ml?: number;
  balance_ml?: number;
  opened_date?: string | Date;
  status?: PerfumeOpenBottleStatus;
  bottle?: CreateOpenBottleDto;
  // Decant prices
  prices?: CreateDecantPriceDto[];
  decant_prices?: CreateDecantPriceDto[];
  deduct_stock?: boolean;
  createdby?: string;
}

export interface DecantRegistrationResult {
  perfume: Perfume;
  open_bottle: PerfumeOpenBottle;
  decant_prices: PerfumeDecantPrice[];
}

export interface CreatePerfumeDto {
  code: string;
  brand_syskey: string;
  name: string;
  type?: PerfumeType;
  size_ml: number;
  qty?: number;
  gender?: PerfumeGender;
  original_price?: number;
  sell_price?: number;
  discount_percent?: number;
  status?: PerfumeStatus;
  createdby?: string;
}

export interface PerfumePaginationQuery {
  currPage?: number | string;
  pageSize?: number | string;
  page?: number | string;
  limit?: number | string;
  search?: string;
}

export interface PaginationMeta {
  total: number;
  currPage: number;
  pageSize: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface PaginatedPerfumeResult {
  items: Perfume[];
  pagination: PaginationMeta;
}

