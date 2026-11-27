import { pool } from '../config/db';
import { PoolClient } from 'pg';
import {
  Perfume,
  CreatePerfumeDto,
  PerfumeType,
  PerfumeGender,
  PerfumeStatus,
  PerfumeOpenBottle,
  PerfumeDecantPrice,
  PerfumeOpenBottleStatus,
  PerfumeDecantPriceStatus,
} from '../types/perfume.types';
import { Service } from 'typedi';

interface PerfumeRow {
  autoid: number;
  syskey: string;
  code: string;
  brand_syskey: string;
  brand_name?: string | null;
  name: string;
  type: string;
  size_ml: number;
  qty: number;
  gender: string;
  original_price: string | number;
  sell_price: string | number;
  discount_percent: string | number;
  status: string;
  createdby?: string | null;
  createddate: Date | string;
  modifiedby?: string | null;
  modifieddate?: Date | string | null;
  balance_ml?: string | number | null;
  open_bottles?: any;
  decant_prices?: any;
}

interface OpenBottleRow {
  autoid: number | string;
  perfume_id: number | string;
  code: string;
  initial_ml: number | string;
  balance_ml: number | string;
  status: string;
  opened_date: Date | string;
  createdby?: string | null;
  createddate: Date | string;
  modifiedby?: string | null;
  modifieddate?: Date | string | null;
}

interface DecantPriceRow {
  autoid: number | string;
  perfume_id: number | string;
  size_ml: number | string;
  sell_price: number | string;
  container_cost: number | string;
  status: string;
  createdby?: string | null;
  createddate: Date | string;
  modifiedby?: string | null;
  modifieddate?: Date | string | null;
}

@Service()
export class PerfumeRepository {
  private basePerfumeSelect = `
    SELECT
      p.*,
      b.name AS brand_name,
      COALESCE(
        (
          SELECT json_agg(
            json_build_object(
              'autoid', ob.autoid,
              'perfume_id', ob.perfume_id,
              'code', ob.code,
              'initial_ml', ob.initial_ml,
              'balance_ml', ob.balance_ml,
              'status', ob.status,
              'opened_date', ob.opened_date,
              'createdby', ob.createdby,
              'createddate', ob.createddate
            ) ORDER BY ob.autoid DESC
          )
          FROM perfume_openbottle ob
          WHERE ob.perfume_id::text = p.syskey::text OR ob.perfume_id::text = p.autoid::text
        ),
        '[]'::json
      ) AS open_bottles,
      COALESCE(
        (
          SELECT json_agg(
            json_build_object(
              'autoid', dp.autoid,
              'perfume_id', dp.perfume_id,
              'size_ml', dp.size_ml,
              'sell_price', dp.sell_price,
              'container_cost', dp.container_cost,
              'status', dp.status,
              'createdby', dp.createdby,
              'createddate', dp.createddate
            ) ORDER BY dp.size_ml ASC
          )
          FROM perfume_decantprice dp
          WHERE dp.perfume_id::text = p.syskey::text OR dp.perfume_id::text = p.autoid::text
        ),
        '[]'::json
      ) AS decant_prices,
      (
        SELECT ob.balance_ml
        FROM perfume_openbottle ob
        WHERE (ob.perfume_id::text = p.syskey::text OR ob.perfume_id::text = p.autoid::text)
          AND ob.status = 'OPENED'
        ORDER BY ob.autoid DESC
        LIMIT 1
      ) AS balance_ml
    FROM perfume p
    LEFT JOIN brand b ON b.syskey = p.brand_syskey
  `;

  private mapRowToPerfume = (row: PerfumeRow): Perfume => {
    let rawOpenBottles = row.open_bottles;
    if (typeof rawOpenBottles === 'string') {
      try {
        rawOpenBottles = JSON.parse(rawOpenBottles);
      } catch {
        rawOpenBottles = [];
      }
    }
    const openBottles: PerfumeOpenBottle[] = Array.isArray(rawOpenBottles)
      ? rawOpenBottles.map((b: any) => ({
          autoid: Number(b.autoid),
          perfume_id: String(b.perfume_id),
          perfume_syskey: String(b.perfume_id),
          code: String(b.code),
          initial_ml: Number(b.initial_ml),
          balance_ml: Number(b.balance_ml),
          status: b.status as PerfumeOpenBottleStatus,
          opened_date: b.opened_date,
          createdby: b.createdby || null,
          createddate: b.createddate,
        }))
      : [];

    let rawDecantPrices = row.decant_prices;
    if (typeof rawDecantPrices === 'string') {
      try {
        rawDecantPrices = JSON.parse(rawDecantPrices);
      } catch {
        rawDecantPrices = [];
      }
    }
    const decantPrices: PerfumeDecantPrice[] = Array.isArray(rawDecantPrices)
      ? rawDecantPrices.map((d: any) => ({
          autoid: Number(d.autoid),
          perfume_id: String(d.perfume_id),
          perfume_syskey: String(d.perfume_id),
          size_ml: Number(d.size_ml),
          sell_price: Number(d.sell_price),
          container_cost: Number(d.container_cost || 0),
          status: d.status as PerfumeDecantPriceStatus,
          createdby: d.createdby || null,
          createddate: d.createddate || new Date().toISOString(),
        }))
      : [];

    let balanceMl: number | null = null;
    if (row.balance_ml !== null && row.balance_ml !== undefined) {
      balanceMl = Number(row.balance_ml);
    } else if (openBottles.length > 0) {
      const activeBottle = openBottles.find((b) => b.status === 'OPENED') || openBottles[0];
      balanceMl = activeBottle ? activeBottle.balance_ml : null;
    }

    return {
      autoid: Number(row.autoid),
      syskey: String(row.syskey),
      code: row.code,
      brand_syskey: String(row.brand_syskey),
      brand_name: row.brand_name || undefined,
      name: row.name,
      type: row.type as PerfumeType,
      size_ml: Number(row.size_ml),
      qty: Number(row.qty),
      gender: row.gender as PerfumeGender,
      original_price: Number(row.original_price),
      sell_price: Number(row.sell_price),
      discount_percent: Number(row.discount_percent),
      status: row.status as PerfumeStatus,
      createdby: row.createdby || null,
      createddate: row.createddate,
      modifiedby: row.modifiedby || null,
      modifieddate: row.modifieddate || null,
      balance_ml: balanceMl,
      open_bottles: openBottles,
      decant_prices: decantPrices,
    };
  };

  async findAll(): Promise<Perfume[]> {
    const query = `
      ${this.basePerfumeSelect}
      ORDER BY p.autoid DESC
    `;
    const result = await pool.query<PerfumeRow>(query);
    return result.rows.map((row) => this.mapRowToPerfume(row));
  }

  async findWithPagination(params: {
    page: number;
    limit: number;
    search?: string;
  }): Promise<{ items: Perfume[]; total: number }> {
    const { page, limit, search } = params;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const values: any[] = [];

    if (search && search.trim()) {
      values.push(`%${search.trim()}%`);
      const searchParamIdx = `$${values.length}`;
      conditions.push(`(p.name ILIKE ${searchParamIdx} OR p.code ILIKE ${searchParamIdx} OR b.name ILIKE ${searchParamIdx})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countQuery = `
      SELECT COUNT(*) AS total
      FROM perfume p
      LEFT JOIN brand b ON b.syskey = p.brand_syskey
      ${whereClause}
    `;
    const countRes = await pool.query<{ total: string | number }>(countQuery, values);
    const total = Number(countRes.rows[0]?.total || 0);

    const dataValues = [...values, limit, offset];
    const limitParamIdx = `$${dataValues.length - 1}`;
    const offsetParamIdx = `$${dataValues.length}`;

    const dataQuery = `
      ${this.basePerfumeSelect}
      ${whereClause}
      ORDER BY p.autoid DESC
      LIMIT ${limitParamIdx} OFFSET ${offsetParamIdx}
    `;
    const dataRes = await pool.query<PerfumeRow>(dataQuery, dataValues);
    const items = dataRes.rows.map((row) => this.mapRowToPerfume(row));

    return { items, total };
  }

  async findByCode(code: string): Promise<Perfume | null> {
    const query = `
      ${this.basePerfumeSelect}
      WHERE LOWER(TRIM(p.code)) = LOWER(TRIM($1))
      LIMIT 1
    `;
    const result = await pool.query<PerfumeRow>(query, [code]);
    if (result.rows.length === 0 || !result.rows[0]) return null;
    return this.mapRowToPerfume(result.rows[0]);
  }

  async findBySyskey(syskey: string, client?: PoolClient): Promise<Perfume | null> {
    const runner = client || pool;
    const query = `
      ${this.basePerfumeSelect}
      WHERE p.syskey::text = LOWER(TRIM($1))
      LIMIT 1
    `;
    const result = await runner.query<PerfumeRow>(query, [syskey.trim()]);
    if (result.rows.length === 0 || !result.rows[0]) return null;
    return this.mapRowToPerfume(result.rows[0]);
  }

  async create(data: CreatePerfumeDto, createdby?: string): Promise<Perfume> {
    const query = `
      INSERT INTO perfume (
        code,
        brand_syskey,
        name,
        type,
        size_ml,
        qty,
        gender,
        original_price,
        sell_price,
        discount_percent,
        status,
        createdby
      )
      VALUES (
        $1, $2, $3,
        COALESCE($4, 'EDP'),
        $5,
        COALESCE($6, 0),
        COALESCE($7, 'Unisex'),
        COALESCE($8, 0),
        COALESCE($9, 0),
        COALESCE($10, 0),
        $11,
        $12
      )
      RETURNING *
    `;

    const values = [
      data.code.trim(),
      data.brand_syskey,
      data.name.trim(),
      data.type || 'EDP',
      data.size_ml,
      data.qty !== undefined ? data.qty : 0,
      data.gender || 'Unisex',
      data.original_price !== undefined ? data.original_price : 0,
      data.sell_price !== undefined ? data.sell_price : 0,
      data.discount_percent !== undefined ? data.discount_percent : 0,
      1,
      createdby || data.createdby || null,
    ];

    const result = await pool.query<PerfumeRow>(query, values);
    return this.mapRowToPerfume(result.rows[0]!);
  }

  private mapRowToOpenBottle = (row: OpenBottleRow): PerfumeOpenBottle => {
    return {
      autoid: Number(row.autoid),
      perfume_id: String(row.perfume_id),
      perfume_syskey: String(row.perfume_id),
      code: row.code,
      initial_ml: Number(row.initial_ml),
      balance_ml: Number(row.balance_ml),
      status: row.status as PerfumeOpenBottleStatus,
      opened_date: row.opened_date,
      createdby: row.createdby || null,
      createddate: row.createddate,
      modifiedby: row.modifiedby || null,
      modifieddate: row.modifieddate || null,
    };
  };

  private mapRowToDecantPrice = (row: DecantPriceRow): PerfumeDecantPrice => {
    return {
      autoid: Number(row.autoid),
      perfume_id: String(row.perfume_id),
      perfume_syskey: String(row.perfume_id),
      size_ml: Number(row.size_ml),
      sell_price: Number(row.sell_price),
      container_cost: Number(row.container_cost),
      status: row.status as PerfumeDecantPriceStatus,
      createdby: row.createdby || null,
      createddate: row.createddate,
      modifiedby: row.modifiedby || null,
      modifieddate: row.modifieddate || null,
    };
  };

  async findByAutoid(autoid: number, client?: PoolClient): Promise<Perfume | null> {
    const runner = client || pool;
    const query = `
      ${this.basePerfumeSelect}
      WHERE p.autoid = $1
      LIMIT 1
    `;
    const result = await runner.query<PerfumeRow>(query, [autoid]);
    if (result.rows.length === 0 || !result.rows[0]) return null;
    return this.mapRowToPerfume(result.rows[0]);
  }

  async findOpenBottleByCode(code: string, client?: PoolClient): Promise<PerfumeOpenBottle | null> {
    const runner = client || pool;
    const query = `
      SELECT *
      FROM perfume_openbottle
      WHERE LOWER(TRIM(code)) = LOWER(TRIM($1))
      LIMIT 1
    `;
    const result = await runner.query<OpenBottleRow>(query, [code]);
    if (result.rows.length === 0 || !result.rows[0]) return null;
    return this.mapRowToOpenBottle(result.rows[0]);
  }

  async findOpenBottlesByPerfumeId(perfumeId: string | number, client?: PoolClient): Promise<PerfumeOpenBottle[]> {
    const runner = client || pool;
    const query = `
      SELECT *
      FROM perfume_openbottle
      WHERE perfume_id::text = $1::text
      ORDER BY autoid DESC
    `;
    const result = await runner.query<OpenBottleRow>(query, [String(perfumeId).trim()]);
    return result.rows.map((r) => this.mapRowToOpenBottle(r));
  }

  async getNextOpenBottleCode(perfumeId: string | number, perfumeCode: string, client?: PoolClient): Promise<string> {
    const runner = client || pool;
    const countRes = await runner.query<{ count: string | number }>(
      'SELECT COUNT(*) AS count FROM perfume_openbottle WHERE perfume_id::text = $1::text',
      [String(perfumeId).trim()]
    );
    let index = Number(countRes.rows[0]?.count || 0) + 1;
    let candidate = `${perfumeCode}-OB${String(index).padStart(3, '0')}`;

    while (true) {
      const check = await runner.query('SELECT autoid FROM perfume_openbottle WHERE code = $1 LIMIT 1', [candidate]);
      if (check.rows.length === 0) break;
      index++;
      candidate = `${perfumeCode}-OB${String(index).padStart(3, '0')}`;
    }

    return candidate;
  }

  async createOpenBottle(
    data: {
      perfume_id: string | number;
      code: string;
      initial_ml: number;
      balance_ml: number;
      status?: PerfumeOpenBottleStatus;
      opened_date?: string | Date;
      createdby?: string | null;
    },
    client?: PoolClient
  ): Promise<PerfumeOpenBottle> {
    const runner = client || pool;
    const query = `
      INSERT INTO perfume_openbottle (
        perfume_id,
        code,
        initial_ml,
        balance_ml,
        status,
        opened_date,
        createdby
      )
      VALUES (
        $1, $2, $3, $4,
        COALESCE($5, 'OPENED'),
        COALESCE($6, CURRENT_DATE),
        $7
      )
      RETURNING *
    `;

    const values = [
      String(data.perfume_id).trim(),
      data.code.trim(),
      data.initial_ml,
      data.balance_ml,
      data.status || 'OPENED',
      data.opened_date || null,
      data.createdby || null,
    ];

    const result = await runner.query<OpenBottleRow>(query, values);
    return this.mapRowToOpenBottle(result.rows[0]!);
  }

  async updateOpenBottle(
    autoid: number,
    data: {
      balance_ml: number;
      status?: PerfumeOpenBottleStatus;
      modifiedby?: string | null;
    },
    client?: PoolClient
  ): Promise<PerfumeOpenBottle> {
    const runner = client || pool;
    const query = `
      UPDATE perfume_openbottle
      SET
        balance_ml = $1,
        status = COALESCE($2, status),
        modifiedby = $3,
        modifieddate = (now() AT TIME ZONE 'Asia/Yangon')
      WHERE autoid = $4
      RETURNING *
    `;
    const result = await runner.query<OpenBottleRow>(query, [
      data.balance_ml,
      data.status || (data.balance_ml === 0 ? 'EMPTY' : 'OPENED'),
      data.modifiedby || null,
      autoid,
    ]);
    return this.mapRowToOpenBottle(result.rows[0]!);
  }

  async findDecantPricesByPerfumeId(perfumeId: string | number, client?: PoolClient): Promise<PerfumeDecantPrice[]> {
    const runner = client || pool;
    const query = `
      SELECT *
      FROM perfume_decantprice
      WHERE perfume_id::text = $1::text
      ORDER BY size_ml ASC
    `;
    const result = await runner.query<DecantPriceRow>(query, [String(perfumeId).trim()]);
    return result.rows.map((r) => this.mapRowToDecantPrice(r));
  }

  async upsertDecantPrice(
    data: {
      perfume_id: string | number;
      size_ml: number;
      sell_price: number;
      container_cost?: number;
      status?: PerfumeDecantPriceStatus;
      createdby?: string | null;
    },
    client?: PoolClient
  ): Promise<PerfumeDecantPrice> {
    const runner = client || pool;

    // 1. Check if a price entry already exists for this (perfume_id, size_ml)
    const existing = await runner.query<DecantPriceRow>(
      `SELECT autoid FROM perfume_decantprice WHERE perfume_id::text = $1::text AND size_ml = $2 LIMIT 1`,
      [String(data.perfume_id).trim(), data.size_ml]
    );

    if (existing.rows.length > 0 && existing.rows[0]) {
      // 2. Update existing entry
      const updateQuery = `
        UPDATE perfume_decantprice
        SET
          sell_price = $1,
          container_cost = COALESCE($2, 0),
          status = COALESCE($3, 'ACTIVE'),
          modifiedby = $4,
          modifieddate = (now() AT TIME ZONE 'Asia/Yangon')
        WHERE autoid = $5
        RETURNING *
      `;
      const updateValues = [
        data.sell_price,
        data.container_cost !== undefined ? data.container_cost : 0,
        data.status || 'ACTIVE',
        data.createdby || null,
        existing.rows[0].autoid,
      ];
      const result = await runner.query<DecantPriceRow>(updateQuery, updateValues);
      return this.mapRowToDecantPrice(result.rows[0]!);
    } else {
      // 3. Insert new entry
      const insertQuery = `
        INSERT INTO perfume_decantprice (
          perfume_id,
          size_ml,
          sell_price,
          container_cost,
          status,
          createdby
        )
        VALUES ($1, $2, $3, COALESCE($4, 0), COALESCE($5, 'ACTIVE'), $6)
        RETURNING *
      `;
      const insertValues = [
        String(data.perfume_id).trim(),
        data.size_ml,
        data.sell_price,
        data.container_cost !== undefined ? data.container_cost : 0,
        data.status || 'ACTIVE',
        data.createdby || null,
      ];
      const result = await runner.query<DecantPriceRow>(insertQuery, insertValues);
      return this.mapRowToDecantPrice(result.rows[0]!);
    }
  }

  async decrementPerfumeQty(perfumeId: number, qty: number = 1, client?: PoolClient): Promise<void> {
    const runner = client || pool;
    const query = `
      UPDATE perfume
      SET qty = qty - $2,
          modifieddate = (now() AT TIME ZONE 'Asia/Yangon')
      WHERE autoid = $1 AND qty >= $2
    `;
    await runner.query(query, [perfumeId, qty]);
  }
}

export const perfumeRepository = new PerfumeRepository();

