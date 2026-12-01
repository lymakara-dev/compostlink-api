import { BadRequestException } from '@nestjs/common';

export interface Paged<T> {
  total: number;
  items: T[];
}

export interface Pagination {
  limit: number;
  offset: number;
}

/**
 * Parses `limit` and `offset` query strings. ValidationPipe has no `transform`,
 * so query values arrive as strings.
 */
export function parsePagination(
  limit?: string,
  offset?: string,
  defaultLimit = 20,
  maxLimit = 100,
): Pagination {
  const parse = (value: string | undefined, fallback: number, name: string) => {
    if (value === undefined || value === '') return fallback;
    if (!/^\d+$/.test(value)) {
      throw new BadRequestException(`${name} must be a non-negative integer`);
    }
    return Number(value);
  };
  const parsedLimit = parse(limit, defaultLimit, 'limit');
  return {
    limit: Math.min(Math.max(parsedLimit, 1), maxLimit),
    offset: parse(offset, 0, 'offset'),
  };
}
