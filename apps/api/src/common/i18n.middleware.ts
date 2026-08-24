import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

declare global {
  namespace Express {
    interface Request {
      userLanguage: string;
      supportedLanguages: string[];
    }
  }
}

const SUPPORTED_LANGUAGES = ['zh-CN', 'en-US'];
const DEFAULT_LANGUAGE = 'zh-CN';

@Injectable()
export class I18nMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const acceptLang = req.headers['accept-language'] || '';
    const queryLang = req.query.lang as string;

    let lang = DEFAULT_LANGUAGE;
    if (queryLang && SUPPORTED_LANGUAGES.includes(queryLang)) {
      lang = queryLang;
    } else if (acceptLang) {
      const preferred = acceptLang
        .split(',')
        .map((s) => s.split(';')[0].trim())
        .find((l) => SUPPORTED_LANGUAGES.includes(l));
      if (preferred) lang = preferred;
    }

    req.userLanguage = lang;
    req.supportedLanguages = SUPPORTED_LANGUAGES;
    next();
  }
}
