import { Request, Response, NextFunction } from 'express';
import { Controller, Get, Post, Inject } from '../decorators';
import { PerfumeService } from '../services/perfume.service';
import { Container } from 'typedi';
import { verifyToken } from '../middlewares';

@Controller('/perfumes')
export class PerfumeController {
  @Inject(() => PerfumeService)
  private perfumeSvc!: PerfumeService;

  @Get('/', verifyToken)
  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const currPage = req.query.currPage ?? req.query.page;
      const pageSize = req.query.pageSize ?? req.query.limit;
      const search = (req.query.search || req.query.searchValue || req.query.search_value || req.query.q) as string | undefined;

      const result = await this.perfumeSvc.getPerfumes({
        currPage: currPage ? Number(currPage) : 1,
        pageSize: pageSize ? Number(pageSize) : 10,
        search,
      });

      res.status(200).json({
        success: true,
        data: result.items,
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  @Post('/list', verifyToken)
  async getList(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const currPage = req.query.currPage ?? req.query.page;
      const pageSize = req.query.pageSize ?? req.query.limit;
      const search = req.body?.search ?? req.body?.searchValue ?? req.query?.search;

      const result = await this.perfumeSvc.getPerfumes({
        currPage: currPage ? Number(currPage) : 1,
        pageSize: pageSize ? Number(pageSize) : 10,
        search: typeof search === 'string' ? search : undefined,
      });

      res.status(200).json({
        success: true,
        data: result.items,
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  @Get('/:syskey')
  async getBySyskey(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { syskey } = req.params;
      const perfume = await this.perfumeSvc.getPerfumeBySyskey(syskey as string);
      res.status(200).json({
        success: true,
        data: perfume,
      });
    } catch (error) {
      next(error);
    }
  }

  @Post('/decant/register', verifyToken)
  async registerDecant(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const createdBy = req.user?.userid || req.body?.createdby;
      const result = await this.perfumeSvc.registerDecant(req.body, createdBy);
      res.status(201).json({
        success: true,
        message: 'Decant perfume registered successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  @Post('/decant', verifyToken)
  async registerDecantAlias(req: Request, res: Response, next: NextFunction): Promise<void> {
    return this.registerDecant(req, res, next);
  }

  @Get('/decant/:identifier', verifyToken)
  async getDecant(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { identifier } = req.params;
      const result = await this.perfumeSvc.getDecantInfoByPerfume(identifier as string);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  @Post('/', verifyToken)
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      // If client calls POST / with { search: "" } and currPage/pageSize instead of a create payload
      if (!req.body?.code && (req.body?.search !== undefined || req.query.currPage !== undefined || req.query.pageSize !== undefined)) {
        return this.getList(req, res, next);
      }

      const createdBy = req.user?.userid || req.body?.createdby;
      const perfume = await this.perfumeSvc.createPerfume(req.body, createdBy);
      res.status(201).json({
        success: true,
        message: 'Perfume created successfully',
        data: perfume,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const perfumeController = Container.get(PerfumeController);

